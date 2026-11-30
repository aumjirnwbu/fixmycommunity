import app, { prisma } from './app.js'

const port = Number(process.env.PORT || 4000)
app.listen(port, () => console.log(`FixMyCommunity API running at http://localhost:${port}`))
process.on('beforeExit', async () => { await prisma.$disconnect() })
