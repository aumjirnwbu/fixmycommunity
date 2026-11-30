import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { prisma } from '../db.js'
import { getJwtSecret } from '../jwt.js'
import { allowRoles, requireAuth, type AuthRequest } from '../middleware.js'
const router = Router()
const issueImageBucket = 'issue-images'
const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'] as const
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const fileExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

const issueInput = z.object({
  title: z.string().min(5).max(140),
  description: z.string().min(10).max(2000),
  location: z.string().min(2),
  address: z.string().optional(),
  categoryId: z.string(),
  priority: z.enum(['LOW','MEDIUM','HIGH','URGENT']).optional(),
  images: z.array(z.string().url()).max(6).optional(),
})

function getStorageClient() {
  const supabaseUrl = process.env.SUPABASE_URL
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !secretKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY must be configured')
  }
  return createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

router.get('/', async (req, res) => {
  const { status, categoryId, q, mine, assigned } = req.query
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  let currentUser: {id:string;role:string}|null = null
  if (token) { try { const jwt = await import('jsonwebtoken'); const payload = jwt.default.verify(token, getJwtSecret()) as {id:string}; const user = await prisma.user.findUnique({where:{id:payload.id},select:{id:true,role:true}}); if(user) currentUser=user } catch {} }
  const issues = await prisma.issue.findMany({ where: { status: typeof status === 'string' ? status as never : undefined, categoryId: typeof categoryId === 'string' ? categoryId : undefined, reporterId: mine === 'true' && currentUser ? currentUser.id : undefined, assigneeId: assigned === 'true' && currentUser ? currentUser.id : undefined, OR: typeof q === 'string' ? [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] : undefined }, include: { category: true, reporter: { select: { id: true, fullName: true } }, images: true, assignee: { select: { id: true, fullName: true } } }, orderBy: { createdAt: 'desc' } })
  res.json({ issues })
})
router.get('/summary', async (_req, res) => {
  const [total, statuses, categoryCount] = await Promise.all([
    prisma.issue.count(),
    prisma.issue.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.category.count({ where: { isActive: true } }),
  ])
  const counts = Object.fromEntries(
    statuses.map(({ status, _count }: { status: string; _count: { _all: number } }) => [
      status,
      _count._all,
    ]),
  )
  res.json({
    summary: {
      total,
      resolved: counts.RESOLVED || 0,
      inProgress: counts.IN_PROGRESS || 0,
      pending: counts.PENDING || 0,
      categoryCount,
    },
  })
})
router.get('/categories', async (_req, res) => res.json({ categories: await prisma.category.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }) }))
router.post('/upload-url', requireAuth, allowRoles('CITIZEN', 'ADMIN'), async (req: AuthRequest, res) => {
  const parsed = z.object({
    mimeType: z.enum(allowedMimeTypes),
    size: z.number().int().positive().max(MAX_IMAGE_BYTES),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'รองรับรูป JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB' })

  try {
    const storage = getStorageClient()
    const extension = fileExtensions[parsed.data.mimeType]
    const path = `issues/${req.user!.id}/${randomUUID()}.${extension}`
    const { data, error } = await storage.storage.from(issueImageBucket).createSignedUploadUrl(path)
    if (error) throw error
    const { data: publicImage } = storage.storage.from(issueImageBucket).getPublicUrl(path)
    res.json({ path, token: data.token, publicUrl: publicImage.publicUrl })
  } catch (error) {
    console.error('Unable to create Supabase Storage upload URL', error)
    res.status(503).json({ message: 'ไม่สามารถเตรียมพื้นที่อัปโหลดรูปได้' })
  }
})
router.get('/:id', async (req, res) => {
  const issue = await prisma.issue.findFirst({ where: { OR: [{ id: req.params.id }, { referenceNo: req.params.id }] }, include: { category: true, reporter: { select: { id: true, fullName: true } }, assignee: { select: { id: true, fullName: true } }, images: true, updates: { include: { author: { select: { fullName: true, role: true } } }, orderBy: { createdAt: 'asc' } } } })
  if (!issue) return res.status(404).json({ message: 'Issue not found' })
  res.json({ issue })
})
router.post('/', requireAuth, allowRoles('CITIZEN','ADMIN'), async (req: AuthRequest, res) => {
  const parsed = issueInput.safeParse(req.body)
  if (!parsed.success) {
    const errors = parsed.error.flatten()
    const details = Object.entries(errors.fieldErrors)
      .map(([field, messages]) => `${field}: ${messages.join(', ')}`)
      .join('; ')
    console.warn('Invalid issue submission', errors.fieldErrors)
    return res.status(400).json({
      message: details ? `Please check the report details (${details})` : 'Please check the report details',
      errors,
    })
  }
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId } })
  if (!category) return res.status(400).json({ message: 'Select a valid category' })

  try {
    const referenceNo = `FMC-${Date.now().toString().slice(-8)}`
    const { images = [], ...details } = parsed.data

    const issue = await prisma.issue.create({
      data: {
        ...details,
        referenceNo,
        reporterId: req.user!.id,
        categoryId: category.id,
        priority: parsed.data.priority || 'MEDIUM',
        images: { create: images.map(url => ({ url })) },
      },
      include: { category: true, images: true },
    })
    await prisma.activityLog.create({ data: { action: 'CREATED', entity: 'ISSUE', entityId: issue.id, details: `Created report ${referenceNo}`, userId: req.user!.id } })
    res.status(201).json({ issue })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save report images'
    res.status(400).json({ message })
  }
})
router.delete('/uploads', requireAuth, allowRoles('CITIZEN', 'ADMIN'), async (req: AuthRequest, res) => {
  const parsed = z.object({ paths: z.array(z.string()).min(1).max(6) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid image cleanup request' })

  const userPath = `issues/${req.user!.id}/`
  const validPaths = parsed.data.paths.every(path =>
    path.startsWith(userPath) && /^issues\/[A-Za-z0-9_-]+\/[a-f0-9-]+\.(?:jpg|png|webp)$/.test(path),
  )
  if (!validPaths) return res.status(400).json({ message: 'Invalid image path' })

  try {
    const { error } = await getStorageClient().storage.from(issueImageBucket).remove(parsed.data.paths)
    if (error) throw error
    res.status(204).end()
  } catch (error) {
    console.error('Unable to remove uploaded issue images', error)
    res.status(503).json({ message: 'ไม่สามารถลบรูปที่อัปโหลดไม่สำเร็จได้' })
  }
})
router.patch('/:id/status', requireAuth, allowRoles('STAFF','ADMIN'), async (req: AuthRequest, res) => {
  const issueId = req.params.id
  if (typeof issueId !== 'string') return res.status(400).json({ message: 'Invalid issue ID' })
  const parsed = z.object({ status: z.enum(['PENDING','UNDER_REVIEW','IN_PROGRESS','RESOLVED','REJECTED']), note: z.string().min(3).max(1000).optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid status update' })
  const issue = await prisma.issue.update({ where: { id: issueId }, data: { status: parsed.data.status }, include: { reporter: true } })
  await prisma.workUpdate.create({ data: { issueId: issue.id, authorId: req.user!.id, status: parsed.data.status, note: parsed.data.note || `Status changed to ${parsed.data.status}` } })
  await prisma.notification.create({ data: { userId: issue.reporterId, issueId: issue.id, title: 'Report status updated', message: `${issue.referenceNo} is now ${parsed.data.status.replaceAll('_',' ').toLowerCase()}.` } })
  await prisma.activityLog.create({data:{action:'STATUS_UPDATED',entity:'ISSUE',entityId:issue.id,details:`${issue.referenceNo} status changed to ${parsed.data.status}`,userId:req.user!.id}})
  res.json({ issue })
})
router.patch('/:id/assign', requireAuth, allowRoles('ADMIN'), async (req, res) => {
  const issueId = req.params.id
  if (typeof issueId !== 'string') return res.status(400).json({ message: 'Invalid issue ID' })
  const parsed = z.object({ assigneeId: z.string() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'A staff member is required' })
  const staff = await prisma.user.findFirst({ where: { id: parsed.data.assigneeId, role: 'STAFF', isActive: true } })
  if (!staff) return res.status(400).json({ message: 'Staff account not found' })
  const issue = await prisma.issue.update({ where: { id: issueId }, data: { assigneeId: staff.id }, include: { assignee: { select: { id: true, fullName: true } } } })
  await prisma.notification.create({ data: { userId: staff.id, issueId: issue.id, title: 'New issue assigned', message: `You have been assigned ${issue.referenceNo}.` } })
  await prisma.activityLog.create({data:{action:'ASSIGNED',entity:'ISSUE',entityId:issue.id,details:`Assigned ${issue.referenceNo} to ${staff.fullName}`,userId:(req as AuthRequest).user!.id}})
  res.json({ issue })
})
router.delete('/:id', requireAuth, allowRoles('ADMIN'), async (req: AuthRequest, res) => {
  const issueId = req.params.id
  if (typeof issueId !== 'string') return res.status(400).json({ message: 'Invalid issue ID' })
  const issue = await prisma.issue.findUnique({where:{id:issueId}})
  if(!issue) return res.status(404).json({message:'ไม่พบรายการปัญหา'})
  await prisma.issue.delete({where:{id:issue.id}})
  await prisma.activityLog.create({data:{action:'DELETED',entity:'ISSUE',entityId:issue.id,details:`Deleted ${issue.referenceNo}`,userId:req.user!.id}})
  res.json({success:true})
})

export default router
