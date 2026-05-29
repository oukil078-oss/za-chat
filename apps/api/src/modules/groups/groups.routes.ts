import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as service from './groups.service';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => ok(res, { groups: await service.listGroups(req.userId!) })));

router.post(
  '/',
  validate(
    z.object({
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500).optional(),
      avatarUrl: z.string().url().optional(),
      memberIds: z.array(z.string()).max(256).optional(),
      isPrivate: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => ok(res, { group: await service.createGroup(req.userId!, req.body) }, 201)),
);

router.post(
  '/join',
  validate(z.object({ inviteCode: z.string().min(4) })),
  asyncHandler(async (req, res) => ok(res, { group: await service.joinByInvite(req.userId!, req.body.inviteCode) })),
);

router.get('/:id', asyncHandler(async (req, res) => ok(res, { group: await service.getGroup(req.userId!, req.params.id) })));

router.patch(
  '/:id',
  validate(
    z.object({
      name: z.string().trim().min(1).max(80).optional(),
      description: z.string().trim().max(500).nullable().optional(),
      avatarUrl: z.string().url().nullable().optional(),
      announcementOnly: z.boolean().optional(),
      isPrivate: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => ok(res, { group: await service.updateGroup(req.userId!, req.params.id, req.body) })),
);

router.post(
  '/:id/members',
  validate(z.object({ memberIds: z.array(z.string()).min(1) })),
  asyncHandler(async (req, res) => ok(res, { group: await service.addMembers(req.userId!, req.params.id, req.body.memberIds) })),
);

router.delete(
  '/:id/members/:userId',
  asyncHandler(async (req, res) => ok(res, await service.removeMember(req.userId!, req.params.id, req.params.userId))),
);

router.patch(
  '/:id/members/:userId/role',
  validate(z.object({ role: z.enum(['ADMIN', 'MEMBER']) })),
  asyncHandler(async (req, res) => ok(res, { group: await service.changeRole(req.userId!, req.params.id, req.params.userId, req.body.role) })),
);

router.post('/:id/leave', asyncHandler(async (req, res) => ok(res, await service.leaveGroup(req.userId!, req.params.id))));
router.delete('/:id', asyncHandler(async (req, res) => ok(res, await service.deleteGroup(req.userId!, req.params.id))));

export default router;
