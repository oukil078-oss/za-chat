import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    let settings = await prisma.userSettings.findUnique({ where: { userId: req.userId! } });
    if (!settings) settings = await prisma.userSettings.create({ data: { userId: req.userId! } });
    return ok(res, { settings });
  }),
);

const settingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  notifyNewMessage: z.boolean().optional(),
  notifyContactRequest: z.boolean().optional(),
  notifyGroupInvite: z.boolean().optional(),
  notifyMentions: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  browserNotifications: z.boolean().optional(),
  showReadReceipts: z.boolean().optional(),
  showLastSeen: z.boolean().optional(),
  showTypingIndicator: z.boolean().optional(),
  enterToSend: z.boolean().optional(),
});

router.patch(
  '/',
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await prisma.userSettings.upsert({
      where: { userId: req.userId! },
      update: req.body,
      create: { userId: req.userId!, ...req.body },
    });
    return ok(res, { settings });
  }),
);

export default router;
