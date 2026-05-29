import { prisma } from './prisma';

/** Deterministic key for a 1:1 conversation, independent of who initiates. */
export function directKey(a: string, b: string): string {
  return [a, b].sort().join(':');
}

/** True if A has blocked B or B has blocked A. */
export async function isBlockedEitherWay(a: string, b: string): Promise<boolean> {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { id: true },
  });
  return !!block;
}

/** True if A and B are mutually accepted contacts. */
export async function areContacts(a: string, b: string): Promise<boolean> {
  const c = await prisma.contact.findUnique({
    where: { ownerId_peerId: { ownerId: a, peerId: b } },
    select: { id: true },
  });
  return !!c;
}

/** Public-safe shape for a user with profile. */
export function publicUser(u: any) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    phone: u.phone,
    presence: u.presence,
    lastSeenAt: u.lastSeenAt,
    displayName: u.profile?.displayName ?? u.username,
    avatarUrl: u.profile?.avatarUrl ?? null,
    bio: u.profile?.bio ?? null,
    accentColor: u.profile?.accentColor ?? null,
  };
}

/** Lightweight shape (no email/phone) for non-contacts in search results. */
export function discoverUser(u: any, relationship: string) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.profile?.displayName ?? u.username,
    avatarUrl: u.profile?.avatarUrl ?? null,
    accentColor: u.profile?.accentColor ?? null,
    relationship, // none | contact | outgoing | incoming | blocked | self
  };
}
