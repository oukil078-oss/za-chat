import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { publicUser } from '../../lib/relations';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const unreadOnly = req.query.unread === 'true';
    const notifications = await prisma.notification.findMany({
      where: { recipientId: req.userId!, ...(unreadOnly ? { isRead: false } : {}) },
      include: { actor: { include: { profile: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unreadCount = await prisma.notification.count({
      where: { recipientId: req.userId!, isRead: false },
    });
    return ok(res, {
      unreadCount,
      notifications: notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        data: n.data,
        isRead: n.isRead,
        createdAt: n.createdAt,
        actor: n.actor ? publicUser(n.actor) : null,
      })),
    });
  }),
);

router.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { id: req.params.id, recipientId: req.userId! },
      data: { isRead: true },
    });
    return ok(res, { success: true });
  }),
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { recipientId: req.userId!, isRead: false },
      data: { isRead: true },
    });
    return ok(res, { success: true });
  }),
);

export default router;
