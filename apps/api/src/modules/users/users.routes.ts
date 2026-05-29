import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as service from './users.service';

const router = Router();
router.use(requireAuth);

router.get(
  '/search',
  validate(z.object({ q: z.string().min(1) }), 'query'),
  asyncHandler(async (req, res) => {
    const results = await service.searchUsers(req.userId!, String(req.query.q));
    return ok(res, { results });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const user = await service.getUserById(req.userId!, req.params.id);
    return ok(res, { user });
  }),
);

export default router;
