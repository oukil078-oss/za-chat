import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as service from './messages.service';

const router = Router();
router.use(requireAuth);

router.patch(
  '/:id',
  validate(z.object({ content: z.string().min(1).max(8000) })),
  asyncHandler(async (req, res) =>
    ok(res, { message: await service.editMessage(req.userId!, req.params.id, req.body.content) }),
  ),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === 'everyone' ? 'everyone' : 'me';
    if (scope === 'everyone') {
      return ok(res, { message: await service.deleteForEveryone(req.userId!, req.params.id) });
    }
    return ok(res, await service.deleteForMe(req.userId!, req.params.id));
  }),
);

router.post(
  '/:id/reactions',
  validate(z.object({ emoji: z.string().min(1).max(16) })),
  asyncHandler(async (req, res) =>
    ok(res, await service.toggleReaction(req.userId!, req.params.id, req.body.emoji)),
  ),
);

export default router;
