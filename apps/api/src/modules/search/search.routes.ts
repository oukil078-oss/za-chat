import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { publicUser } from '../../lib/relations';

const router = Router();
router.use(requireAuth);

/**
 * Global search across messages, conversations (groups), and contacts —
 * scoped to what the viewer is allowed to see.
 */
router.get(
  '/',
  validate(z.object({ q: z.string().min(1) }), 'query'),
  asyncHandler(async (req, res) => {
    const q = String(req.query.q).trim();
    const userId = req.userId!;
    if (q.length < 2) return ok(res, { messages: [], conversations: [], contacts: [] });

    // conversations the viewer belongs to
    const myConvoIds = (
      await prisma.conversationMember.findMany({
        where: { userId, leftAt: null },
        select: { conversationId: true },
      })
    ).map((c) => c.conversationId);

    const [messages, groups, contacts] = await Promise.all([
      prisma.message.findMany({
        where: {
          conversationId: { in: myConvoIds },
          deletedForAll: false,
          content: { contains: q, mode: 'insensitive' },
        },
        include: { sender: { include: { profile: true } }, conversation: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.conversation.findMany({
        where: {
          id: { in: myConvoIds },
          type: 'GROUP',
          name: { contains: q, mode: 'insensitive' },
        },
        take: 10,
      }),
      prisma.contact.findMany({
        where: {
          ownerId: userId,
          peer: {
            OR: [
              { username: { contains: q, mode: 'insensitive' } },
              { profile: { displayName: { contains: q, mode: 'insensitive' } } },
            ],
          },
        },
        include: { peer: { include: { profile: true } } },
        take: 10,
      }),
    ]);

    return ok(res, {
      messages: messages.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        content: m.content,
        createdAt: m.createdAt,
        sender: m.sender ? publicUser(m.sender) : null,
        conversationName: m.conversation.type === 'GROUP' ? m.conversation.name : null,
      })),
      conversations: groups.map((g) => ({ id: g.id, name: g.name, avatarUrl: g.avatarUrl, type: g.type })),
      contacts: contacts.map((c) => publicUser(c.peer)),
    });
  }),
);

export default router;
