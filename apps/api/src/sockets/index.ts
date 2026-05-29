import { Server } from 'socket.io';
import type http from 'http';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { verifyAccessToken } from '../lib/jwt';
import {
  setIO,
  userRoom,
  convoRoom,
  emitToConversation,
  emitToMembers,
} from './io';
import { handleConnect, handleDisconnect, presenceSnapshot, isOnline } from './presence';
import * as messages from '../modules/messages/messages.service';

interface AuthedSocketData {
  userId: string;
  username: string;
}

/** Member ids of a conversation (active members only). */
async function memberIds(conversationId: string): Promise<string[]> {
  const rows = await prisma.conversationMember.findMany({
    where: { conversationId, leftAt: null },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

async function isMember(conversationId: string, userId: string): Promise<boolean> {
  const m = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { leftAt: true },
  });
  return !!m && !m.leftAt;
}

export function attachRealtime(server: http.Server): Server {
  const io = new Server(server, {
    cors: { origin: env.CORS_ORIGINS, credentials: true },
    transports: ['websocket', 'polling'],
    pingTimeout: 25000,
  });
  setIO(io);

  // ---- Authentication middleware ----
  io.use((socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      (socket.handshake.headers.authorization?.replace('Bearer ', '') as string | undefined);
    if (!token) return next(new Error('UNAUTHORIZED'));
    try {
      const payload = verifyAccessToken(token);
      (socket.data as AuthedSocketData).userId = payload.sub;
      (socket.data as AuthedSocketData).username = payload.username;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const { userId, username } = socket.data as AuthedSocketData;
    socket.join(userRoom(userId));
    logger.debug({ userId, username, sid: socket.id }, 'socket connected');

    // join all the user's conversation rooms
    const convos = await prisma.conversationMember.findMany({
      where: { userId, leftAt: null },
      select: { conversationId: true },
    });
    for (const c of convos) socket.join(convoRoom(c.conversationId));

    // presence
    await handleConnect(userId, socket.id);
    socket.emit('presence:snapshot', await presenceSnapshot(userId));

    // ---- typing indicators ----
    socket.on('typing:start', async ({ conversationId }: { conversationId: string }) => {
      if (!conversationId || !(await isMember(conversationId, userId))) return;
      socket.to(convoRoom(conversationId)).emit('typing:start', { conversationId, userId, username });
    });

    socket.on('typing:stop', async ({ conversationId }: { conversationId: string }) => {
      if (!conversationId) return;
      socket.to(convoRoom(conversationId)).emit('typing:stop', { conversationId, userId });
    });

    // ---- send message (with ack for optimistic UI reconciliation) ----
    socket.on(
      'message:send',
      async (
        payload: {
          conversationId: string;
          content?: string;
          type?: 'TEXT' | 'IMAGE' | 'FILE' | 'VOICE';
          replyToId?: string;
          clientId?: string;
          attachments?: any[];
        },
        ack?: (res: { ok: boolean; message?: unknown; error?: string; clientId?: string }) => void,
      ) => {
        try {
          const message = await messages.sendMessage(userId, payload.conversationId, payload);
          const ids = await memberIds(payload.conversationId);

          // make sure all online members are subscribed to the room (e.g. brand new convo)
          emitToConversation(payload.conversationId, 'message:new', { message, clientId: payload.clientId });
          // also nudge personal rooms so list/unread updates even if room not joined
          emitToMembers(ids, 'conversation:bump', {
            conversationId: payload.conversationId,
            lastMessage: message,
          });

          ack?.({ ok: true, message, clientId: payload.clientId });
        } catch (err: any) {
          ack?.({ ok: false, error: err?.message ?? 'Failed to send', clientId: payload.clientId });
        }
      },
    );

    // ---- mark read ----
    socket.on('message:read', async ({ conversationId }: { conversationId: string }) => {
      try {
        const result = await messages.markRead(userId, conversationId);
        if (result.readMessageIds.length) {
          emitToConversation(conversationId, 'message:read', {
            conversationId,
            userId,
            messageIds: result.readMessageIds,
            readAt: result.readAt,
          });
        }
      } catch {
        /* ignore */
      }
    });

    // ---- reactions ----
    socket.on('message:react', async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      try {
        const { conversationId, message } = await messages.toggleReaction(userId, messageId, emoji);
        emitToConversation(conversationId, 'message:reaction', { conversationId, message });
      } catch {
        /* ignore */
      }
    });

    // ---- explicit room join (e.g., after creating a group / opening new DM) ----
    socket.on('conversation:join', async ({ conversationId }: { conversationId: string }) => {
      if (await isMember(conversationId, userId)) socket.join(convoRoom(conversationId));
    });

    // ---- presence ping ----
    socket.on('presence:check', async (_p, ack?: (online: string[]) => void) => {
      const snap = await presenceSnapshot(userId);
      ack?.(snap.map((s) => s.userId));
    });

    socket.on('disconnect', async () => {
      await handleDisconnect(userId, socket.id);
      logger.debug({ userId, sid: socket.id }, 'socket disconnected');
    });
  });

  return io;
}

export { isOnline };
