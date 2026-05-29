import { nanoid } from 'nanoid';
import { prisma } from '../../lib/prisma';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import { areContacts, publicUser } from '../../lib/relations';

const includeConvo = {
  members: { where: { leftAt: null }, include: { user: { include: { profile: true } } } },
  messages: { where: { deletedForAll: false }, orderBy: { createdAt: 'desc' as const }, take: 1 },
};

async function requireRole(conversationId: string, userId: string, roles: string[]) {
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!member || member.leftAt) throw Forbidden('You are not a member of this group');
  if (!roles.includes(member.role)) throw Forbidden('You do not have permission for this action');
  return member;
}

/** Create a group. Initial members must be the creator's contacts. */
export async function createGroup(
  ownerId: string,
  input: { name: string; description?: string; avatarUrl?: string; memberIds?: string[]; isPrivate?: boolean },
) {
  const memberIds = Array.from(new Set(input.memberIds ?? [])).filter((id) => id !== ownerId);

  // Only allow adding mutually-accepted contacts.
  for (const id of memberIds) {
    if (!(await areContacts(ownerId, id))) {
      throw BadRequest('You can only add your contacts to a group');
    }
  }

  const convo = await prisma.conversation.create({
    data: {
      type: 'GROUP',
      name: input.name.trim(),
      description: input.description?.trim() || null,
      avatarUrl: input.avatarUrl || null,
      isPrivate: input.isPrivate ?? true,
      inviteCode: nanoid(10),
      createdById: ownerId,
      lastMessageAt: new Date(),
      members: {
        create: [
          { userId: ownerId, role: 'OWNER' },
          ...memberIds.map((id) => ({ userId: id, role: 'MEMBER' as const })),
        ],
      },
      messages: {
        create: {
          type: 'SYSTEM',
          systemEvent: 'group.created',
          content: `Group created`,
          senderId: ownerId,
        },
      },
    },
    include: includeConvo,
  });

  // notify added members
  if (memberIds.length) {
    await prisma.notification.createMany({
      data: memberIds.map((id) => ({
        recipientId: id,
        actorId: ownerId,
        type: 'GROUP_INVITE' as const,
        title: 'Added to a group',
        body: convo.name ?? 'New group',
        data: { conversationId: convo.id },
      })),
    });
  }

  return serializeGroup(convo, ownerId);
}

function serializeGroup(convo: any, viewerId: string) {
  const me = convo.members.find((m: any) => m.userId === viewerId);
  return {
    id: convo.id,
    type: convo.type,
    name: convo.name,
    description: convo.description,
    avatarUrl: convo.avatarUrl,
    isPrivate: convo.isPrivate,
    announcementOnly: convo.announcementOnly,
    inviteCode: convo.inviteCode,
    membersCount: convo.members.length,
    createdAt: convo.createdAt,
    lastMessageAt: convo.lastMessageAt,
    members: convo.members.map((m: any) => ({ userId: m.userId, role: m.role, user: publicUser(m.user) })),
    me: me ? { role: me.role, isPinned: me.isPinned, isArchived: me.isArchived, isMuted: me.isMuted, unreadCount: me.unreadCount } : null,
  };
}

export async function listGroups(userId: string) {
  const groups = await prisma.conversation.findMany({
    where: { type: 'GROUP', members: { some: { userId, leftAt: null } } },
    include: includeConvo,
    orderBy: { lastMessageAt: 'desc' },
  });
  return groups.map((g) => serializeGroup(g, userId));
}

export async function getGroup(userId: string, groupId: string) {
  await requireRole(groupId, userId, ['OWNER', 'ADMIN', 'MEMBER']);
  const convo = await prisma.conversation.findUnique({ where: { id: groupId }, include: includeConvo });
  if (!convo || convo.type !== 'GROUP') throw NotFound('Group not found');
  return serializeGroup(convo, userId);
}

export async function updateGroup(
  userId: string,
  groupId: string,
  patch: { name?: string; description?: string | null; avatarUrl?: string | null; announcementOnly?: boolean; isPrivate?: boolean },
) {
  await requireRole(groupId, userId, ['OWNER', 'ADMIN']);
  const convo = await prisma.conversation.update({
    where: { id: groupId },
    data: {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
      ...(patch.announcementOnly !== undefined ? { announcementOnly: patch.announcementOnly } : {}),
      ...(patch.isPrivate !== undefined ? { isPrivate: patch.isPrivate } : {}),
    },
    include: includeConvo,
  });
  return serializeGroup(convo, userId);
}

export async function addMembers(userId: string, groupId: string, memberIds: string[]) {
  await requireRole(groupId, userId, ['OWNER', 'ADMIN']);
  const ids = Array.from(new Set(memberIds));

  const existing = await prisma.conversationMember.findMany({
    where: { conversationId: groupId, userId: { in: ids } },
  });
  const existingIds = new Set(existing.filter((e) => !e.leftAt).map((e) => e.userId));

  const toAdd = ids.filter((id) => !existingIds.has(id));
  for (const id of toAdd) {
    if (!(await areContacts(userId, id))) throw BadRequest('You can only add your contacts');
  }

  await prisma.$transaction(async (tx) => {
    for (const id of toAdd) {
      // re-activate if they left before
      const prev = existing.find((e) => e.userId === id);
      if (prev) {
        await tx.conversationMember.update({ where: { id: prev.id }, data: { leftAt: null, role: 'MEMBER' } });
      } else {
        await tx.conversationMember.create({ data: { conversationId: groupId, userId: id, role: 'MEMBER' } });
      }
    }
    if (toAdd.length) {
      await tx.message.create({
        data: { conversationId: groupId, senderId: userId, type: 'SYSTEM', systemEvent: 'member.added', content: `${toAdd.length} member(s) added` },
      });
      await tx.notification.createMany({
        data: toAdd.map((id) => ({ recipientId: id, actorId: userId, type: 'GROUP_INVITE' as const, title: 'Added to a group', data: { conversationId: groupId } })),
      });
    }
  });

  return getGroup(userId, groupId);
}

export async function removeMember(userId: string, groupId: string, targetId: string) {
  const actor = await requireRole(groupId, userId, ['OWNER', 'ADMIN']);
  const target = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: groupId, userId: targetId } },
  });
  if (!target || target.leftAt) throw NotFound('Member not found');
  if (target.role === 'OWNER') throw Forbidden('The owner cannot be removed');
  if (target.role === 'ADMIN' && actor.role !== 'OWNER') throw Forbidden('Only the owner can remove an admin');

  await prisma.$transaction([
    prisma.conversationMember.update({ where: { id: target.id }, data: { leftAt: new Date() } }),
    prisma.message.create({ data: { conversationId: groupId, senderId: userId, type: 'SYSTEM', systemEvent: 'member.removed', content: 'A member was removed' } }),
  ]);
  return { success: true };
}

export async function changeRole(userId: string, groupId: string, targetId: string, role: 'ADMIN' | 'MEMBER') {
  await requireRole(groupId, userId, ['OWNER']);
  const target = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: groupId, userId: targetId } },
  });
  if (!target || target.leftAt) throw NotFound('Member not found');
  if (target.role === 'OWNER') throw Forbidden('Cannot change the owner role');
  await prisma.conversationMember.update({ where: { id: target.id }, data: { role } });
  return getGroup(userId, groupId);
}

export async function leaveGroup(userId: string, groupId: string) {
  const member = await requireRole(groupId, userId, ['OWNER', 'ADMIN', 'MEMBER']);

  if (member.role === 'OWNER') {
    // transfer ownership to an admin or oldest member, else delete the group
    const candidate = await prisma.conversationMember.findFirst({
      where: { conversationId: groupId, leftAt: null, userId: { not: userId } },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    });
    if (!candidate) {
      await prisma.conversation.delete({ where: { id: groupId } });
      return { success: true, deleted: true };
    }
    await prisma.conversationMember.update({ where: { id: candidate.id }, data: { role: 'OWNER' } });
  }

  await prisma.$transaction([
    prisma.conversationMember.update({ where: { id: member.id }, data: { leftAt: new Date() } }),
    prisma.message.create({ data: { conversationId: groupId, senderId: userId, type: 'SYSTEM', systemEvent: 'member.left', content: 'A member left the group' } }),
  ]);
  return { success: true, deleted: false };
}

export async function deleteGroup(userId: string, groupId: string) {
  await requireRole(groupId, userId, ['OWNER']);
  await prisma.conversation.delete({ where: { id: groupId } });
  return { success: true };
}

export async function joinByInvite(userId: string, inviteCode: string) {
  const convo = await prisma.conversation.findUnique({ where: { inviteCode }, include: { members: true } });
  if (!convo || convo.type !== 'GROUP') throw NotFound('Invalid invite link');

  const existing = convo.members.find((m) => m.userId === userId);
  if (existing && !existing.leftAt) return getGroup(userId, convo.id);

  if (existing) {
    await prisma.conversationMember.update({ where: { id: existing.id }, data: { leftAt: null } });
  } else {
    await prisma.conversationMember.create({ data: { conversationId: convo.id, userId, role: 'MEMBER' } });
  }
  await prisma.message.create({ data: { conversationId: convo.id, senderId: userId, type: 'SYSTEM', systemEvent: 'member.joined', content: 'A member joined via invite link' } });
  return getGroup(userId, convo.id);
}
