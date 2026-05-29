import { prisma } from '../../lib/prisma';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import { areContacts, directKey, isBlockedEitherWay, publicUser } from '../../lib/relations';

/** Ensure the viewer is an active member of a conversation; returns the membership. */
export async function requireMembership(userId: string, conversationId: string) {
  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  if (!member || member.leftAt) throw Forbidden('You are not a member of this conversation');
  return member;
}

function serializeConversation(convo: any, viewerId: string) {
  const me = convo.members.find((m: any) => m.userId === viewerId);
  const others = convo.members.filter((m: any) => m.userId !== viewerId);

  let title = convo.name;
  let avatarUrl = convo.avatarUrl;
  let peer = null;
  if (convo.type === 'DIRECT') {
    const other = others[0]?.user;
    peer = publicUser(other);
    title = peer?.displayName ?? 'Direct message';
    avatarUrl = peer?.avatarUrl ?? null;
  }

  const last = convo.messages?.[0];

  return {
    id: convo.id,
    type: convo.type,
    title,
    avatarUrl,
    description: convo.description ?? null,
    isPrivate: convo.isPrivate,
    announcementOnly: convo.announcementOnly,
    peer,
    createdAt: convo.createdAt,
    lastMessageAt: convo.lastMessageAt,
    membersCount: convo.members.length,
    members: convo.members.map((m: any) => ({
      userId: m.userId,
      role: m.role,
      user: publicUser(m.user),
    })),
    me: me
      ? {
          role: me.role,
          isPinned: me.isPinned,
          isArchived: me.isArchived,
          isMuted: me.isMuted,
          unreadCount: me.unreadCount,
          lastReadAt: me.lastReadAt,
        }
      : null,
    lastMessage: last
      ? {
          id: last.id,
          type: last.type,
          content: last.deletedForAll ? null : last.content,
          deletedForAll: last.deletedForAll,
          senderId: last.senderId,
          createdAt: last.createdAt,
        }
      : null,
  };
}

export async function listConversations(userId: string, opts: { archived?: boolean } = {}) {
  const memberships = await prisma.conversation.findMany({
    where: {
      members: {
        some: { userId, leftAt: null, isArchived: opts.archived ?? false },
      },
    },
    include: {
      members: { where: { leftAt: null }, include: { user: { include: { profile: true } } } },
      messages: {
        where: { deletedForAll: false },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { lastMessageAt: 'desc' },
  });

  // sort: pinned first, then recency
  const serialized = memberships.map((c) => serializeConversation(c, userId));
  serialized.sort((a, b) => {
    const ap = a.me?.isPinned ? 1 : 0;
    const bp = b.me?.isPinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    const at = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bt = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return bt - at;
  });
  return serialized;
}

export async function getConversation(userId: string, conversationId: string) {
  await requireMembership(userId, conversationId);
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      members: { where: { leftAt: null }, include: { user: { include: { profile: true } } } },
      messages: { where: { deletedForAll: false }, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  if (!convo) throw NotFound('Conversation not found');
  return serializeConversation(convo, userId);
}

/**
 * Open (or create) a DIRECT conversation with a contact.
 * HARD RULE: must be mutually-accepted contacts AND not blocked.
 */
export async function openDirect(userId: string, peerId: string) {
  if (userId === peerId) throw BadRequest('You cannot open a chat with yourself');

  if (await isBlockedEitherWay(userId, peerId)) {
    throw Forbidden('You cannot message this user');
  }
  if (!(await areContacts(userId, peerId))) {
    throw Forbidden('You can only message users after you are mutually connected');
  }

  const key = directKey(userId, peerId);
  let convo = await prisma.conversation.findUnique({
    where: { directKey: key },
    include: {
      members: { where: { leftAt: null }, include: { user: { include: { profile: true } } } },
      messages: { where: { deletedForAll: false }, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!convo) {
    convo = await prisma.conversation.create({
      data: {
        type: 'DIRECT',
        directKey: key,
        createdById: userId,
        lastMessageAt: new Date(),
        members: {
          create: [
            { userId, role: 'MEMBER' },
            { userId: peerId, role: 'MEMBER' },
          ],
        },
      },
      include: {
        members: { where: { leftAt: null }, include: { user: { include: { profile: true } } } },
        messages: true,
      },
    });
  }

  return serializeConversation(convo, userId);
}

/** Per-member conversation state toggles. */
export async function updateMemberState(
  userId: string,
  conversationId: string,
  patch: { isPinned?: boolean; isArchived?: boolean; isMuted?: boolean; mutedUntil?: Date | null },
) {
  await requireMembership(userId, conversationId);
  const updated = await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: patch,
  });
  return {
    isPinned: updated.isPinned,
    isArchived: updated.isArchived,
    isMuted: updated.isMuted,
    mutedUntil: updated.mutedUntil,
  };
}

/** Clear chat for self (hide history before now). */
export async function clearChat(userId: string, conversationId: string) {
  await requireMembership(userId, conversationId);
  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { clearedAt: new Date(), unreadCount: 0 },
  });
  return { success: true };
}
