import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { prisma } from '../db.js'
import { requireAuth, type AuthRequest } from '../middleware.js'
import { getJwtSecret } from '../jwt.js'
const router = Router()
const credentials = z.object({ email: z.string().email(), password: z.string().min(8) })
const isTestEmail = (email: string) => email.toLowerCase().endsWith('.test')
router.post('/register', async (req, res) => {
  const parsed = credentials.extend({ fullName: z.string().min(2), phone: z.string().optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Please check the registration details', errors: parsed.error.flatten() })
  if (process.env.NODE_ENV === 'production' && isTestEmail(parsed.data.email)) return res.status(400).json({ message: 'Please use a valid email address' })
  const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (exists) return res.status(409).json({ message: 'Email is already registered' })
  const passwordHash = await bcrypt.hash(parsed.data.password, 12)
  const user = await prisma.user.create({ data: { fullName: parsed.data.fullName, email: parsed.data.email, phone: parsed.data.phone, passwordHash } })
  const token = jwt.sign({ id: user.id }, getJwtSecret(), { expiresIn: '7d' })
  res.status(201).json({ token, user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } })
})
router.post('/login', async (req, res) => {
  const parsed = credentials.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Valid email and password are required' })
  if (process.env.NODE_ENV === 'production' && isTestEmail(parsed.data.email)) return res.status(401).json({ message: 'Email or password is incorrect' })
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect' })
  const token = jwt.sign({ id: user.id }, getJwtSecret(), { expiresIn: '7d' })
  res.json({ token, user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } })
})
router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ fullName:z.string().min(2).optional(), phone:z.string().nullable().optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({message:'ข้อมูลโปรไฟล์ไม่ถูกต้อง'})
  const user = await prisma.user.update({where:{id:req.user!.id},data:parsed.data,select:{id:true,fullName:true,email:true,phone:true,role:true,createdAt:true}})
  res.json({user})
})
router.patch('/me/password', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({
    currentPassword: z.string().min(8),
    newPassword: z.string().min(8),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' })
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return res.status(400).json({ message: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม' })
  }
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } })
  if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) {
    return res.status(400).json({ message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' })
  }
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12)
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } })
  res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' })
})
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, fullName: true, email: true, phone: true, role: true, createdAt: true } })
  res.json({ user })
})
export default router
