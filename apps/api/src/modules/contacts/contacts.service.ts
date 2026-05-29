import { prisma } from '../../lib/prisma';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../lib/errors';
import { directKey, publicUser } from '../../lib/relations';

/**
 * Send a contact request.
 * Rules enforced:
 *  - cannot add yourself
 *  - cannot send if blocked either way
 *  - cannot send if already contacts
 *  - cannot duplicate a pending outgoing request
 *  - if the OTHER user already sent YOU a pending request, auto-accept (mutual intent)
 */
export async function sendRequest(senderId: string, targetIdentifier: string, message?: string) {
  const id = targetIdentifier.trim();

  const target = await prisma.user.findFirst({
    where: { OR: [{ id }, { username: id }, { email: id.toLowerCase() }, { phone: id }] },
    include: { profile: true },
  });
  if (!target) throw NotFound('No user found with that email, phone, or username');
  if (target.id === senderId) throw BadRequest('You cannot add yourself');

  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: senderId, blockedId: target.id },
        { blockerId: target.id, blockedId: senderId },
      ],
    },
  });
  if (block) throw Forbidden('You cannot send a request to this user');

  const existingContact = await prisma.contact.findUnique({
    where: { ownerId_peerId: { ownerId: senderId, peerId: target.id } },
  });
  if (existingContact) throw Conflict('You are already connected with this user');

  // If they already invited us → accept instead of creating a reverse request.
  const reverse = await prisma.contactRequest.findFirst({
    where: { senderId: target.id, receiverId: senderId, status: 'PENDING' },
  });
  if (reverse) {
    await acceptRequest(senderId, reverse.id);
    return { autoAccepted: true, contact: publicUser(target) };
  }

  // Reuse a previous request row if one exists for this direction.
  const existingReq = await prisma.contactRequest.findUnique({
    where: { senderId_receiverId: { senderId, receiverId: target.id } },
  });

  let request;
  if (existingReq) {
    if (existingReq.status === 'PENDING') throw Conflict('You already have a pending request to this user');
    request = await prisma.contactRequest.update({
      where: { id: existingReq.id },
      data: { status: 'PENDING', message: message?.slice(0, 280), respondedAt: null, createdAt: new Date() },
    });
  } else {
    request = await prisma.contactRequest.create({
      data: { senderId, receiverId: target.id, message: message?.slice(0, 280) },
    });
  }

  await prisma.notification.create({
    data: {
      recipientId: target.id,
      actorId: senderId,
      type: 'CONTACT_REQUEST',
      title: 'New contact request',
      body: message?.slice(0, 280) ?? null,
      data: { requestId: request.id },
    },
  });

  return { autoAccepted: false, request: { id: request.id, status: request.status } };
}

/** Accept an incoming request → create symmetric contacts + ensure a DIRECT conversation. */
export async function acceptRequest(userId: string, requestId: string) {
  const req = await prisma.contactRequest.findUnique({ where: { id: requestId } });
  if (!req) throw NotFound('Request not found');
  if (req.receiverId !== userId) throw Forbidden('This request is not addressed to you');
  if (req.status !== 'PENDING') throw BadRequest('This request is no longer pending');

  const a = req.senderId;
  const b = req.receiverId;
  const key = directKey(a, b);

  await prisma.$transaction(async (tx) => {
    await tx.contactRequest.update({
      where: { id: requestId },
      data: { status: 'ACCEPTED', respondedAt: new Date() },
    });

    // symmetric contact rows
    await tx.contact.createMany({
      data: [
        { ownerId: a, peerId: b },
        { ownerId: b, peerId: a },
      ],
      skipDuplicates: true,
    });

    // create the DIRECT conversation if it doesn't exist
    const existing = await tx.conversation.findUnique({ where: { directKey: key } });
    if (!existing) {
      await tx.conversation.create({
        data: {
          type: 'DIRECT',
          directKey: key,
          createdById: b,
          lastMessageAt: new Date(),
          members: {
            create: [
              { userId: a, role: 'MEMBER' },
              { userId: b, role: 'MEMBER' },
            ],
          },
        },
      });
    }

    await tx.notification.create({
      data: {
        recipientId: a,
        actorId: b,
        type: 'CONTACT_ACCEPTED',
        title: 'Contact request accepted',
        data: { userId: b },
      },
    });
  });

  return { success: true };
}

export async function rejectRequest(userId: string, requestId: string) {
  const req = await prisma.contactRequest.findUnique({ where: { id: requestId } });
  if (!req) throw NotFound('Request not found');
  if (req.receiverId !== userId) throw Forbidden('This request is not addressed to you');
  if (req.status !== 'PENDING') throw BadRequest('This request is no longer pending');

  await prisma.contactRequest.update({
    where: { id: requestId },
    data: { status: 'REJECTED', respondedAt: new Date() },
  });
  return { success: true };
}

export async function cancelRequest(userId: string, requestId: string) {
  const req = await prisma.contactRequest.findUnique({ where: { id: requestId } });
  if (!req) throw NotFound('Request not found');
  if (req.senderId !== userId) throw Forbidden('You can only cancel your own requests');
  if (req.status !== 'PENDING') throw BadRequest('This request is no longer pending');

  await prisma.contactRequest.update({
    where: { id: requestId },
    data: { status: 'CANCELLED', respondedAt: new Date() },
  });
  return { success: true };
}

export async function listIncoming(userId: string) {
  const reqs = await prisma.contactRequest.findMany({
    where: { receiverId: userId, status: 'PENDING' },
    include: { sender: { include: { profile: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return reqs.map((r) => ({
    id: r.id,
    message: r.message,
    createdAt: r.createdAt,
    user: publicUser(r.sender),
  }));
}

export async function listOutgoing(userId: string) {
  const reqs = await prisma.contactRequest.findMany({
    where: { senderId: userId, status: 'PENDING' },
    include: { receiver: { include: { profile: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return reqs.map((r) => ({
    id: r.id,
    message: r.message,
    createdAt: r.createdAt,
    user: publicUser(r.receiver),
  }));
}

export async function listContacts(userId: string) {
  const contacts = await prisma.contact.findMany({
    where: { ownerId: userId },
    include: { peer: { include: { profile: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return contacts.map((c) => publicUser(c.peer));
}

export async function removeContact(userId: string, peerId: string) {
  const contact = await prisma.contact.findUnique({
    where: { ownerId_peerId: { ownerId: userId, peerId } },
  });
  if (!contact) throw NotFound('This user is not in your contacts');

  await prisma.$transaction([
    prisma.contact.deleteMany({
      where: {
        OR: [
          { ownerId: userId, peerId },
          { ownerId: peerId, peerId: userId },
        ],
      },
    }),
    // reset any prior request rows so they can reconnect later
    prisma.contactRequest.updateMany({
      where: {
        OR: [
          { senderId: userId, receiverId: peerId },
          { senderId: peerId, receiverId: userId },
        ],
        status: 'ACCEPTED',
      },
      data: { status: 'CANCELLED' },
    }),
  ]);
  return { success: true };
}

export async function blockUser(userId: string, targetId: string) {
  if (userId === targetId) throw BadRequest('You cannot block yourself');
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw NotFound('User not found');

  await prisma.$transaction([
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
      update: {},
      create: { blockerId: userId, blockedId: targetId },
    }),
    // blocking removes the contact relationship + cancels pending requests
    prisma.contact.deleteMany({
      where: {
        OR: [
          { ownerId: userId, peerId: targetId },
          { ownerId: targetId, peerId: userId },
        ],
      },
    }),
    prisma.contactRequest.updateMany({
      where: {
        OR: [
          { senderId: userId, receiverId: targetId },
          { senderId: targetId, receiverId: userId },
        ],
        status: 'PENDING',
      },
      data: { status: 'CANCELLED' },
    }),
  ]);
  return { success: true };
}

export async function unblockUser(userId: string, targetId: string) {
  await prisma.block.deleteMany({ where: { blockerId: userId, blockedId: targetId } });
  return { success: true };
}

export async function listBlocked(userId: string) {
  const blocks = await prisma.block.findMany({
    where: { blockerId: userId },
    include: { blocked: { include: { profile: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return blocks.map((b) => publicUser(b.blocked));
}
