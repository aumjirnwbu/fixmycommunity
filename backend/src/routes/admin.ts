import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../db.js'
import { allowRoles, requireAuth, type AuthRequest } from '../middleware.js'

const router = Router()
router.use(requireAuth, allowRoles('ADMIN'))

router.get('/users', async (_req, res) => {
  const users = await prisma.user.findMany({ select: { id:true, fullName:true, email:true, phone:true, role:true, isActive:true, createdAt:true }, orderBy:{createdAt:'desc'} })
  res.json({ users })
})
router.post('/users', async (req, res) => {
  const parsed = z.object({ fullName:z.string().min(2), email:z.string().email(), phone:z.string().optional(), password:z.string().min(8), role:z.enum(['CITIZEN','STAFF','ADMIN']) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({message:'ข้อมูลผู้ใช้ไม่ถูกต้อง'})
  if (await prisma.user.findUnique({where:{email:parsed.data.email}})) return res.status(409).json({message:'อีเมลนี้มีบัญชีแล้ว'})
  const {password,...data}=parsed.data
  const user=await prisma.user.create({data:{...data,passwordHash:await bcrypt.hash(password,12)},select:{id:true,fullName:true,email:true,phone:true,role:true,isActive:true,createdAt:true}})
  await prisma.activityLog.create({data:{action:'CREATED',entity:'USER',entityId:user.id,details:`Created ${user.role} account`,userId:(req as AuthRequest).user!.id}})
  res.status(201).json({user})
})
router.patch('/users/:id', async (req, res) => {
  const parsed=z.object({fullName:z.string().min(2).optional(),phone:z.string().nullable().optional(),role:z.enum(['CITIZEN','STAFF','ADMIN']).optional(),isActive:z.boolean().optional()}).safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'ข้อมูลไม่ถูกต้อง'})
  const user=await prisma.user.update({where:{id:req.params.id},data:parsed.data,select:{id:true,fullName:true,email:true,phone:true,role:true,isActive:true,createdAt:true}})
  await prisma.activityLog.create({data:{action:'UPDATED',entity:'USER',entityId:user.id,details:'Updated user account',userId:(req as AuthRequest).user!.id}})
  res.json({user})
})
router.delete('/users/:id', async (req, res) => {
  if(req.params.id===(req as AuthRequest).user!.id)return res.status(400).json({message:'ไม่สามารถลบบัญชีตัวเองได้'})
  await prisma.user.update({where:{id:req.params.id},data:{isActive:false}})
  res.json({success:true,message:'ปิดใช้งานบัญชีแล้ว'})
})
router.get('/categories', async (_req,res)=>res.json({categories:await prisma.category.findMany({orderBy:{createdAt:'desc'}})}))
router.post('/categories', async (req,res)=>{
  const parsed=z.object({name:z.string().min(2).max(80),description:z.string().max(300).optional()}).safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'กรุณาระบุชื่อหมวดหมู่'})
  try { const category=await prisma.category.create({data:parsed.data}); res.status(201).json({category}) }
  catch { res.status(409).json({message:'มีหมวดหมู่นี้อยู่แล้ว'}) }
})
router.patch('/categories/:id',async(req,res)=>{
  const parsed=z.object({name:z.string().min(2).max(80).optional(),description:z.string().max(300).nullable().optional(),isActive:z.boolean().optional()}).safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'ข้อมูลหมวดหมู่ไม่ถูกต้อง'})
  const category=await prisma.category.update({where:{id:req.params.id},data:parsed.data});res.json({category})
})
router.delete('/categories/:id',async(req,res)=>{
  const count=await prisma.issue.count({where:{categoryId:req.params.id}})
  if(count)return res.status(409).json({message:'หมวดหมู่นี้มีรายการปัญหาอยู่ จึงไม่สามารถลบได้ ให้ปิดใช้งานแทน'})
  await prisma.category.delete({where:{id:req.params.id}});res.json({success:true})
})
router.get('/logs',async(_req,res)=>res.json({logs:await prisma.activityLog.findMany({include:{user:{select:{fullName:true,email:true}}},orderBy:{createdAt:'desc'},take:200})}))
router.get('/overview',async(_req,res)=>{
 const [issues,totalUsers,activeUsers,staff,totalStaff,pending,inProgress,resolved]=await Promise.all([
  prisma.issue.count(),
  prisma.user.count(),
  prisma.user.count({where:{isActive:true}}),
  prisma.user.count({where:{role:'STAFF',isActive:true}}),
  prisma.user.count({where:{role:'STAFF'}}),
  prisma.issue.count({where:{status:'PENDING'}}),
  prisma.issue.count({where:{status:'IN_PROGRESS'}}),
  prisma.issue.count({where:{status:'RESOLVED'}}),
 ])
 res.json({overview:{issues,totalUsers,activeUsers,inactiveUsers:totalUsers-activeUsers,staff,totalStaff,pending,inProgress,resolved}})
})
router.get('/analytics',async(_req,res)=>{
 const now=new Date()
 const monthlyStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5,1))
 const [total,resolved,pending,inProgress,statuses,categories,categoryCounts,monthlyIssues,updates,staffMembers]=await Promise.all([
  prisma.issue.count(),
  prisma.issue.count({where:{status:'RESOLVED'}}),
  prisma.issue.count({where:{status:'PENDING'}}),
  prisma.issue.count({where:{status:'IN_PROGRESS'}}),
  prisma.issue.groupBy({by:['status'],_count:{_all:true}}),
  prisma.category.findMany({select:{id:true,name:true}}),
  prisma.issue.groupBy({by:['categoryId'],_count:{_all:true}}),
  prisma.issue.findMany({where:{createdAt:{gte:monthlyStart}},select:{createdAt:true}}),
  prisma.workUpdate.findMany({
   where:{status:'RESOLVED',issue:{status:'RESOLVED'}},
   select:{issueId:true,createdAt:true,issue:{select:{createdAt:true}},author:{select:{id:true,fullName:true,role:true}}},
   orderBy:{createdAt:'asc'},
  }),
  prisma.user.findMany({where:{role:'STAFF'},select:{id:true,fullName:true}}),
 ])
 const months=Array.from({length:6},(_,index)=>{
  const date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-(5-index),1))
  const key=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}`
  return {month:key,count:0}
 })
 const monthCounts=new Map(months.map((month)=>[month.month,month]))
 for(const issue of monthlyIssues){
  const key=`${issue.createdAt.getUTCFullYear()}-${String(issue.createdAt.getUTCMonth()+1).padStart(2,'0')}`
  const month=monthCounts.get(key)
  if(month)month.count+=1
 }
 const countsByCategory=new Map<string,number>(categoryCounts.map(({categoryId,_count}:{categoryId:string;_count:{_all:number}})=>[categoryId,_count._all]))
 const categoryReports=categories.map((category:{id:string;name:string})=>({name:category.name,count:countsByCategory.get(category.id)||0}))
 const resolvedByIssue=new Map<string,{days:number;author:{id:string;fullName:string;role:string}}>()
 for(const update of updates as Array<{issueId:string;createdAt:Date;issue:{createdAt:Date};author:{id:string;fullName:string;role:string}}>) {
  if(!resolvedByIssue.has(update.issueId)){
   resolvedByIssue.set(update.issueId,{
    days:Math.max(0,(update.createdAt.getTime()-update.issue.createdAt.getTime())/86_400_000),
    author:update.author,
   })
  }
 }
 const performance=new Map<string,{id:string;name:string;resolved:number}>(
  staffMembers.map((member:{id:string;fullName:string})=>[
   member.id,
   {id:member.id,name:member.fullName,resolved:0},
  ] as [string,{id:string;name:string;resolved:number}]),
 )
 let totalResolutionDays=0
 for(const resolution of resolvedByIssue.values()){
  totalResolutionDays+=resolution.days
  if(resolution.author.role==='STAFF'){
   const staff=performance.get(resolution.author.id)
   if(staff)staff.resolved+=1
  }
 }
 const statusCounts=Object.fromEntries(statuses.map(({status,_count}:{status:string;_count:{_all:number}})=>[status,_count._all]))
 res.json({
  analytics:{
   overview:{
    total,
    resolved,
    pending,
    inProgress,
    rejected:statusCounts.REJECTED||0,
    underReview:statusCounts.UNDER_REVIEW||0,
    resolutionRate:total?resolved/total*100:0,
    averageResolutionDays:resolvedByIssue.size?totalResolutionDays/resolvedByIssue.size:null,
   },
   monthlyReports:months,
   categoryReports,
   staffPerformance:[...performance.values()].sort((a,b)=>b.resolved-a.resolved).slice(0,5),
  },
 })
})
export default router
