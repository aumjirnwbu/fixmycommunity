import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { prisma } from './db.js'
import { getJwtSecret } from './jwt.js'

export type AuthRequest = Request & { user?: { id: string; role: 'CITIZEN' | 'STAFF' | 'ADMIN' } }
export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ message: 'Authentication required' })
  try {
    const payload = jwt.verify(token, getJwtSecret()) as { id: string }
    const user = await prisma.user.findUnique({ where: { id: payload.id }, select: { id: true, role: true, isActive: true } })
    if (!user?.isActive) return res.status(401).json({ message: 'Account unavailable' })
    req.user = { id: user.id, role: user.role }
    next()
  } catch { return res.status(401).json({ message: 'Invalid or expired token' }) }
}
export function allowRoles(...roles: Array<'CITIZEN' | 'STAFF' | 'ADMIN'>) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'Insufficient permissions' })
    next()
  }
}
