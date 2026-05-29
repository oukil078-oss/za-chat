import { prisma } from '../../lib/prisma';
import { NotFound } from '../../lib/errors';
import { discoverUser, publicUser } from '../../lib/relations';

/**
 * Search users by email, phone, or username.
 * Returns a privacy-aware shape: full details only for existing contacts,
 * limited "discover" details otherwise. Computes the viewer's relationship.
 */
export async function searchUsers(viewerId: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (q.length < 2) return [];

  const lower = q.toLowerCase();

  const users = await prisma.user.findMany({
    where: {
      id: { not: viewerId },
      OR: [
        { username: { contains: q, mode: 'insensitive' } },
        { email: { equals: lower } },
        { phone: { equals: q } },
        // allow partial email/phone match too
        { email: { contains: lower, mode: 'insensitive' } },
        { phone: { contains: q } },
      ],
    },
    include: { profile: true },
    take: 20,
  });

  if (users.length === 0) return [];

  const ids = users.map((u) => u.id);

  const [contacts, outgoing, incoming, blocks] = await Promise.all([
    prisma.contact.findMany({ where: { ownerId: viewerId, peerId: { in: ids } }, select: { peerId: true } }),
    prisma.contactRequest.findMany({
      where: { senderId: viewerId, receiverId: { in: ids }, status: 'PENDING' },
      select: { receiverId: true },
    }),
    prisma.contactRequest.findMany({
      where: { receiverId: viewerId, senderId: { in: ids }, status: 'PENDING' },
      select: { senderId: true },
    }),
    prisma.block.findMany({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: { in: ids } },
          { blockedId: viewerId, blockerId: { in: ids } },
        ],
      },
      select: { blockerId: true, blockedId: true },
    }),
  ]);

  const contactSet = new Set(contacts.map((c) => c.peerId));
  const outgoingSet = new Set(outgoing.map((o) => o.receiverId));
  const incomingSet = new Set(incoming.map((i) => i.senderId));
  const blockedSet = new Set(
    blocks.map((b) => (b.blockerId === viewerId ? b.blockedId : b.blockerId)),
  );

  return users.map((u) => {
    let relationship = 'none';
    if (blockedSet.has(u.id)) relationship = 'blocked';
    else if (contactSet.has(u.id)) relationship = 'contact';
    else if (outgoingSet.has(u.id)) relationship = 'outgoing';
    else if (incomingSet.has(u.id)) relationship = 'incoming';

    // Contacts get full info; others get discover-only.
    return relationship === 'contact' ? { ...publicUser(u), relationship } : discoverUser(u, relationship);
  });
}

export async function getUserById(viewerId: string, userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) throw NotFound('User not found');

  const [contact, outgoing, incoming, block] = await Promise.all([
    prisma.contact.findUnique({ where: { ownerId_peerId: { ownerId: viewerId, peerId: userId } } }),
    prisma.contactRequest.findFirst({ where: { senderId: viewerId, receiverId: userId, status: 'PENDING' } }),
    prisma.contactRequest.findFirst({ where: { senderId: userId, receiverId: viewerId, status: 'PENDING' } }),
    prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: userId },
          { blockerId: userId, blockedId: viewerId },
        ],
      },
    }),
  ]);

  let relationship = 'none';
  if (viewerId === userId) relationship = 'self';
  else if (block) relationship = 'blocked';
  else if (contact) relationship = 'contact';
  else if (outgoing) relationship = 'outgoing';
  else if (incoming) relationship = 'incoming';

  return relationship === 'contact' || relationship === 'self'
    ? { ...publicUser(user), relationship }
    : discoverUser(user, relationship);
}
