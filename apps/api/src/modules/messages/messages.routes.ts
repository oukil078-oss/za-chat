import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { emitToConversation } from '../../sockets/io';
import * as service from './messages.service';

const router = Router();
router.use(requireAuth);

router.patch(
  '/:id',
  validate(z.object({ content: z.string().min(1).max(8000) })),
  asyncHandler(async (req, res) => {
    const message = await service.editMessage(req.userId!, req.params.id, req.body.content);
    emitToConversation(message.conversationId, 'message:updated', { message });
    return ok(res, { message });
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === 'everyone' ? 'everyone' : 'me';
    if (scope === 'everyone') {
      const message = await service.deleteForEveryone(req.userId!, req.params.id);
      emitToConversation(message.conversationId, 'message:deleted', {
        conversationId: message.conversationId,
        messageId: message.id,
        scope: 'everyone',
      });
      return ok(res, { message });
    }
    const result = await service.deleteForMe(req.userId!, req.params.id);
    return ok(res, result);
  }),
);

router.post(
  '/:id/reactions',
  validate(z.object({ emoji: z.string().min(1).max(16) })),
  asyncHandler(async (req, res) => {
    const result = await service.toggleReaction(req.userId!, req.params.id, req.body.emoji);
    emitToConversation(result.conversationId, 'message:reaction', result);
    return ok(res, result);
  }),
);

export default router;
