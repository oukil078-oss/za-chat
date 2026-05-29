import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as convoService from './conversations.service';
import * as msgService from '../messages/messages.service';
import { emitToConversation, emitToMembers } from '../../sockets/io';
import { prisma } from '../../lib/prisma';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const archived = req.query.archived === 'true';
    return ok(res, { conversations: await convoService.listConversations(req.userId!, { archived }) });
  }),
);

router.post(
  '/direct',
  validate(z.object({ peerId: z.string().min(1) })),
  asyncHandler(async (req, res) =>
    ok(res, { conversation: await convoService.openDirect(req.userId!, req.body.peerId) }, 201),
  ),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) =>
    ok(res, { conversation: await convoService.getConversation(req.userId!, req.params.id) }),
  ),
);

router.patch(
  '/:id/state',
  validate(
    z.object({
      isPinned: z.boolean().optional(),
      isArchived: z.boolean().optional(),
      isMuted: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) =>
    ok(res, { state: await convoService.updateMemberState(req.userId!, req.params.id, req.body) }),
  ),
);

router.post(
  '/:id/clear',
  asyncHandler(async (req, res) => ok(res, await convoService.clearChat(req.userId!, req.params.id))),
);

// Messages within a conversation
router.get(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const cursor = req.query.cursor ? String(req.query.cursor) : undefined;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : undefined;
    return ok(res, await msgService.listMessages(req.userId!, req.params.id, { cursor, limit }));
  }),
);

const sendSchema = z.object({
  content: z.string().max(8000).optional(),
  type: z.enum(['TEXT', 'IMAGE', 'FILE', 'VOICE']).optional(),
  replyToId: z.string().optional(),
  clientId: z.string().optional(),
  attachments: z
    .array(
      z.object({
        kind: z.enum(['IMAGE', 'FILE', 'VOICE']),
        url: z.string(),
        fileName: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number().int().nonnegative(),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
        durationSec: z.number().optional(),
        waveform: z.array(z.number()).optional(),
      }),
    )
    .optional(),
});

router.post(
  '/:id/messages',
  validate(sendSchema),
  asyncHandler(async (req, res) => {
    const message = await msgService.sendMessage(req.userId!, req.params.id, req.body);
    emitToConversation(req.params.id, 'message:new', { message, clientId: req.body.clientId });
    const members = await prisma.conversationMember.findMany({
      where: { conversationId: req.params.id, leftAt: null },
      select: { userId: true },
    });
    emitToMembers(members.map((m) => m.userId), 'conversation:bump', {
      conversationId: req.params.id,
      lastMessage: message,
    });
    return ok(res, { message }, 201);
  }),
);

router.post(
  '/:id/read',
  asyncHandler(async (req, res) => ok(res, await msgService.markRead(req.userId!, req.params.id))),
);

router.get(
  '/:id/media',
  asyncHandler(async (req, res) => {
    await convoService.requireMembership(req.userId!, req.params.id);
    const attachments = await prisma.messageAttachment.findMany({
      where: { message: { conversationId: req.params.id, deletedForAll: false } },
      include: { message: { select: { senderId: true, createdAt: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ok(res, {
      media: attachments.map((a) => ({
        id: a.id,
        kind: a.kind,
        url: a.url,
        fileName: a.fileName,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        width: a.width,
        height: a.height,
        durationSec: a.durationSec,
        createdAt: a.createdAt,
        senderId: a.message.senderId,
      })),
    });
  }),
);

export default router;
