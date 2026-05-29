import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as service from './contacts.service';

const router = Router();
router.use(requireAuth);

const sendSchema = z.object({
  identifier: z.string().trim().min(1, 'Provide an email, phone, or username'),
  message: z.string().trim().max(280).optional(),
});

// Contacts
router.get(
  '/',
  asyncHandler(async (req, res) => ok(res, { contacts: await service.listContacts(req.userId!) })),
);

router.delete(
  '/:peerId',
  asyncHandler(async (req, res) => ok(res, await service.removeContact(req.userId!, req.params.peerId))),
);

// Requests
router.post(
  '/requests',
  validate(sendSchema),
  asyncHandler(async (req, res) =>
    ok(res, await service.sendRequest(req.userId!, req.body.identifier, req.body.message), 201),
  ),
);

router.get(
  '/requests/incoming',
  asyncHandler(async (req, res) => ok(res, { requests: await service.listIncoming(req.userId!) })),
);

router.get(
  '/requests/outgoing',
  asyncHandler(async (req, res) => ok(res, { requests: await service.listOutgoing(req.userId!) })),
);

router.post(
  '/requests/:id/accept',
  asyncHandler(async (req, res) => ok(res, await service.acceptRequest(req.userId!, req.params.id))),
);

router.post(
  '/requests/:id/reject',
  asyncHandler(async (req, res) => ok(res, await service.rejectRequest(req.userId!, req.params.id))),
);

router.post(
  '/requests/:id/cancel',
  asyncHandler(async (req, res) => ok(res, await service.cancelRequest(req.userId!, req.params.id))),
);

// Blocks
router.get(
  '/blocks',
  asyncHandler(async (req, res) => ok(res, { blocked: await service.listBlocked(req.userId!) })),
);

router.post(
  '/blocks/:targetId',
  asyncHandler(async (req, res) => ok(res, await service.blockUser(req.userId!, req.params.targetId))),
);

router.delete(
  '/blocks/:targetId',
  asyncHandler(async (req, res) => ok(res, await service.unblockUser(req.userId!, req.params.targetId))),
);

export default router;
