import 'dotenv/config'
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import issueRoutes from './routes/issues.js'
import notificationRoutes from './routes/notifications.js'
import adminRoutes from './routes/admin.js'
import { prisma } from './db.js'

const app = express()
app.use(cors({
  origin: process.env.FRONTEND_URL || (process.env.VERCEL ? true : 'http://localhost:5173'),
}))
app.use(express.json({ limit: '45mb' }))
const uploadsDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads')
app.use('/uploads', express.static(uploadsDirectory, {
  dotfiles: 'deny',
  index: false,
  maxAge: '1d',
}))
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'FixMyCommunity API' }))
app.use('/api/auth', authRoutes)
app.use('/api/issues', issueRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/admin', adminRoutes)
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ message: 'Internal server error' })
})

export default app
export { prisma }
