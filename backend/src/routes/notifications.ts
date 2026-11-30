import { Router } from 'express'
import { prisma } from '../db.js'
import { requireAuth, type AuthRequest } from '../middleware.js'
const router = Router()
router.get('/', requireAuth, async (req: AuthRequest, res) => res.json({ notifications: await prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' } }) }))
router.patch('/read-all', requireAuth, async (req: AuthRequest, res) => { await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } }); res.json({ success: true }) })
router.patch('/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const notificationId = req.params.id
  if (typeof notificationId !== 'string') return res.status(400).json({ message: 'Invalid notification ID' })
  const result = await prisma.notification.updateMany({ where: { id: notificationId, userId: req.user!.id }, data: { isRead: true } })
  if (!result.count) return res.status(404).json({ message: 'Notification not found' })
  res.json({ success: true })
})
export default router
