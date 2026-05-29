import { prisma } from '../lib/prisma';
import { emitToMembers } from './io';

/**
 * In-memory presence tracker. Maps userId -> set of active socket ids.
 * For a single-instance deployment this is authoritative; for multi-instance
 * a Redis adapter + shared store would be layered in (documented in README).
 */
const online = new Map<string, Set<string>>();

export function isOnline(userId: string): boolean {
  return (online.get(userId)?.size ?? 0) > 0;
}

export function onlineUserIds(): string[] {
  return [...online.keys()].filter((id) => isOnline(id));
}

/** Returns the userIds who share at least one conversation with `userId`. */
async function relatedUserIds(userId: string): Promise<string[]> {
  const rows = await prisma.conversationMember.findMany({
    where: {
      leftAt: null,
      conversation: { members: { some: { userId, leftAt: null } } },
    },
    select: { userId: true },
    distinct: ['userId'],
  });
  return [...new Set(rows.map((r) => r.userId))].filter((id) => id !== userId);
}

export async function handleConnect(userId: string, socketId: string) {
  const set = online.get(userId) ?? new Set<string>();
  const wasOffline = set.size === 0;
  set.add(socketId);
  online.set(userId, set);

  if (wasOffline) {
    await prisma.user.update({ where: { id: userId }, data: { presence: 'ONLINE', lastSeenAt: new Date() } });
    const peers = await relatedUserIds(userId);
    emitToMembers(peers, 'presence:update', { userId, presence: 'ONLINE', lastSeenAt: new Date() });
  }
  return { peers: await relatedUserIds(userId) };
}

export async function handleDisconnect(userId: string, socketId: string) {
  const set = online.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) {
    online.delete(userId);
    const lastSeenAt = new Date();
    await prisma.user.update({ where: { id: userId }, data: { presence: 'OFFLINE', lastSeenAt } });
    const peers = await relatedUserIds(userId);
    emitToMembers(peers, 'presence:update', { userId, presence: 'OFFLINE', lastSeenAt });
  }
}

/** Snapshot of which of a user's peers are currently online. */
export async function presenceSnapshot(userId: string) {
  const peers = await relatedUserIds(userId);
  return peers
    .filter((id) => isOnline(id))
    .map((id) => ({ userId: id, presence: 'ONLINE' as const }));
}
