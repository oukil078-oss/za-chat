import { prisma } from '../../lib/prisma';
import { BadRequest, Forbidden, NotFound } from '../../lib/errors';
import { isBlockedEitherWay, publicUser } from '../../lib/relations';
import { requireMembership } from '../conversations/conversations.service';

export function serializeMessage(m: any, viewerId: string) {
  const reactions: Record<string, { count: number; users: string[]; mine: boolean }> = {};
  for (const r of m.reactions ?? []) {
    if (!reactions[r.emoji]) reactions[r.emoji] = { count: 0, users: [], mine: false };
    reactions[r.emoji].count += 1;
    reactions[r.emoji].users.push(r.userId);
    if (r.userId === viewerId) reactions[r.emoji].mine = true;
  }

  return {
    id: m.id,
    conversationId: m.conversationId,
    type: m.type,
    content: m.deletedForAll ? null : m.content,
    deletedForAll: m.deletedForAll,
    senderId: m.senderId,
    sender: m.sender ? publicUser(m.sender) : null,
    systemEvent: m.systemEvent ?? null,
    replyTo: m.replyTo
      ? {
          id: m.replyTo.id,
          content: m.replyTo.deletedForAll ? null : m.replyTo.content,
          type: m.replyTo.type,
          senderId: m.replyTo.senderId,
        }
      : null,
    attachments: (m.attachments ?? []).map((a: any) => ({
      id: a.id,
      kind: a.kind,
      url: a.url,
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      width: a.width,
      height: a.height,
      durationSec: a.durationSec,
      waveform: a.waveform,
    })),
    reactions,
    readBy: (m.readReceipts ?? []).map((r: any) => ({ userId: r.userId, readAt: r.readAt })),
    editedAt: m.editedAt,
    createdAt: m.createdAt,
  };
}

const includeMessage = {
  sender: { include: { profile: true } },
  attachments: true,
  reactions: true,
  readReceipts: true,
  replyTo: true,
} as const;

export async function listMessages(
  userId: string,
  conversationId: string,
  opts: { cursor?: string; limit?: number } = {},
) {
  const member = await requireMembership(userId, conversationId);
  const limit = Math.min(opts.limit ?? 40, 80);

  // delete-for-me ids
  const deleted = await prisma.messageDeletion.findMany({
    where: { userId, message: { conversationId } },
    select: { messageId: true },
  });
  const deletedIds = deleted.map((d) => d.messageId);

  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      id: { notIn: deletedIds.length ? deletedIds : undefined },
      ...(member.clearedAt ? { createdAt: { gt: member.clearedAt } } : {}),
    },
    include: includeMessage,
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });

  const hasMore = messages.length > limit;
  const page = hasMore ? messages.slice(0, limit) : messages;

  return {
    messages: page.reverse().map((m) => serializeMessage(m, userId)),
    nextCursor: hasMore ? page[0].id : null,
    hasMore,
  };
}

/**
 * Send a message via REST (the Socket.IO path reuses this core).
 * Enforces membership + (for DIRECT) not-blocked.
 */
export async function sendMessage(
  userId: string,
  conversationId: string,
  input: {
    content?: string;
    type?: 'TEXT' | 'IMAGE' | 'FILE' | 'VOICE';
    replyToId?: string;
    attachments?: Array<{
      kind: 'IMAGE' | 'FILE' | 'VOICE';
      url: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      width?: number;
      height?: number;
      durationSec?: number;
      waveform?: number[];
    }>;
    clientId?: string;
  },
) {
  await requireMembership(userId, conversationId);

  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { where: { leftAt: null } } },
  });
  if (!convo) throw NotFound('Conversation not found');

  // Block check for direct chats.
  if (convo.type === 'DIRECT') {
    const other = convo.members.find((m) => m.userId !== userId);
    if (other && (await isBlockedEitherWay(userId, other.userId))) {
      throw Forbidden('You cannot message this user');
    }
  }

  // Announcement-only groups: only admins/owners may post.
  if (convo.type === 'GROUP' && convo.announcementOnly) {
    const me = convo.members.find((m) => m.userId === userId);
    if (me && me.role === 'MEMBER') throw Forbidden('Only admins can post in this group');
  }

  const hasContent = input.content && input.content.trim().length > 0;
  const hasAttachments = input.attachments && input.attachments.length > 0;
  if (!hasContent && !hasAttachments) throw BadRequest('Message cannot be empty');

  if (input.replyToId) {
    const parent = await prisma.message.findFirst({
      where: { id: input.replyToId, conversationId },
      select: { id: true },
    });
    if (!parent) throw BadRequest('Cannot reply to a message from another conversation');
  }

  const type =
    input.type ?? (hasAttachments ? (input.attachments![0].kind as any) : 'TEXT');

  const message = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type,
        content: hasContent ? input.content!.trim() : null,
        replyToId: input.replyToId ?? null,
        ...(hasAttachments
          ? {
              attachments: {
                create: input.attachments!.map((a) => ({
                  kind: a.kind,
                  url: a.url,
                  fileName: a.fileName,
                  mimeType: a.mimeType,
                  sizeBytes: a.sizeBytes,
                  width: a.width,
                  height: a.height,
                  durationSec: a.durationSec,
                  waveform: a.waveform ?? undefined,
                })),
              },
            }
          : {}),
      },
      include: includeMessage,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: msg.createdAt },
    });

    // bump unread for everyone except sender
    await tx.conversationMember.updateMany({
      where: { conversationId, userId: { not: userId }, leftAt: null },
      data: { unreadCount: { increment: 1 } },
    });

    // sender's own read marker advances
    await tx.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: msg.createdAt, unreadCount: 0 },
    });

    return msg;
  });

  return serializeMessage(message, userId);
}

export async function markRead(userId: string, conversationId: string) {
  await requireMembership(userId, conversationId);
  const now = new Date();

  const unread = await prisma.message.findMany({
    where: {
      conversationId,
      senderId: { not: userId },
      readReceipts: { none: { userId } },
    },
    select: { id: true },
    take: 500,
  });

  if (unread.length) {
    await prisma.readReceipt.createMany({
      data: unread.map((m) => ({ messageId: m.id, userId, readAt: now })),
      skipDuplicates: true,
    });
  }

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { lastReadAt: now, unreadCount: 0 },
  });

  return { readMessageIds: unread.map((m) => m.id), readAt: now };
}

export async function deleteForMe(userId: string, messageId: string) {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) throw NotFound('Message not found');
  await requireMembership(userId, msg.conversationId);
  await prisma.messageDeletion.upsert({
    where: { messageId_userId: { messageId, userId } },
    update: {},
    create: { messageId, userId },
  });
  return { success: true };
}

export async function deleteForEveryone(userId: string, messageId: string) {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) throw NotFound('Message not found');
  if (msg.senderId !== userId) throw Forbidden('You can only delete your own messages for everyone');

  const updated = await prisma.message.update({
    where: { id: messageId },
    data: {
      deletedForAll: true,
      deletedForAllAt: new Date(),
      content: null,
      attachments: { deleteMany: {} },
    },
    include: includeMessage,
  });
  return serializeMessage(updated, userId);
}

export async function editMessage(userId: string, messageId: string, content: string) {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) throw NotFound('Message not found');
  if (msg.senderId !== userId) throw Forbidden('You can only edit your own messages');
  if (msg.deletedForAll) throw BadRequest('Cannot edit a deleted message');
  if (msg.type !== 'TEXT') throw BadRequest('Only text messages can be edited');

  const updated = await prisma.message.update({
    where: { id: messageId },
    data: { content: content.trim(), editedAt: new Date() },
    include: includeMessage,
  });
  return serializeMessage(updated, userId);
}

export async function toggleReaction(userId: string, messageId: string, emoji: string) {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) throw NotFound('Message not found');
  await requireMembership(userId, msg.conversationId);

  const existing = await prisma.messageReaction.findUnique({
    where: { messageId_userId_emoji: { messageId, userId, emoji } },
  });

  if (existing) {
    await prisma.messageReaction.delete({ where: { id: existing.id } });
  } else {
    await prisma.messageReaction.create({ data: { messageId, userId, emoji } });
  }

  const updated = await prisma.message.findUnique({
    where: { id: messageId },
    include: includeMessage,
  });
  return { conversationId: msg.conversationId, message: serializeMessage(updated, userId) };
}

export { includeMessage };
