import { Server } from 'socket.io';

/**
 * Shared Socket.IO instance + helpers so that REST controllers and the
 * realtime layer can emit through the same path (single source of truth).
 */
let io: Server | null = null;

export function setIO(instance: Server) {
  io = instance;
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.IO not initialised');
  return io;
}

// Room helpers
export const userRoom = (userId: string) => `user:${userId}`;
export const convoRoom = (conversationId: string) => `convo:${conversationId}`;

/** Emit to all of a user's connected devices. */
export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(userRoom(userId)).emit(event, payload);
}

/** Emit to everyone currently in a conversation room. */
export function emitToConversation(conversationId: string, event: string, payload: unknown) {
  io?.to(convoRoom(conversationId)).emit(event, payload);
}

/** Emit to each member's personal room (reaches them even if not in the convo room). */
export function emitToMembers(userIds: string[], event: string, payload: unknown) {
  for (const id of userIds) io?.to(userRoom(id)).emit(event, payload);
}
