# FixMyCommunity

FixMyCommunity เป็นระบบรายงานและติดตามปัญหาของชุมชนแบบ Full-stack รองรับการแจ้งปัญหา แนบรูปภาพ จัดหมวดหมู่ มอบหมายงาน อัปเดตสถานะ และดูสถิติผ่านแดชบอร์ด

Frontend และ Backend ถูกออกแบบให้ deploy รวมกันบน Vercel โดยใช้ Supabase/PostgreSQL เป็นฐานข้อมูลและจัดเก็บรูปภาพ

## คุณสมบัติ

- สมัครสมาชิก เข้าสู่ระบบ และจัดการบัญชีผู้ใช้
- Citizen รายงานปัญหา แนบรูปภาพ และติดตามสถานะ
- Staff ตรวจสอบและอัปเดตสถานะรายงาน
- Admin จัดการผู้ใช้ หมวดหมู่ รายงาน และสถิติ
- ระบบแจ้งเตือนและบันทึกกิจกรรม
- Health check API สำหรับตรวจสอบบริการ
- ใช้ Supabase Storage สำหรับอัปโหลดรูปภาพจากเบราว์เซอร์

## เทคโนโลยี

| ส่วน | เทคโนโลยี |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS |
| Backend | Express 5, TypeScript, Prisma 6 |
| Database | PostgreSQL ผ่าน Supabase |
| Storage | Supabase Storage |
| Authentication | JWT และ bcrypt |
| Deployment | Vercel |

## โครงสร้างโปรเจกต์

```text
FixMyCommunity_Full_Project/
├── frontend/               # React + Vite application
├── backend/                # Express API และ Prisma
│   ├── prisma/schema.prisma
│   └── prisma/seed.ts
├── api/index.ts            # Vercel serverless entry point
├── vercel.json             # Build และ routing configuration
└── README.md
```

## ความต้องการของระบบ

- Node.js 20.19 หรือใหม่กว่า
- npm
- Supabase project ที่มี PostgreSQL database และ Storage bucket

## ตั้งค่าฐานข้อมูลและ Storage

1. สร้าง Supabase project
2. คัดลอก PostgreSQL connection string แบบ pooled ไปตั้งเป็น `DATABASE_URL`
3. คัดลอก direct connection string ไปตั้งเป็น `DIRECT_URL` สำหรับ migration
4. ไปที่ **Storage** สร้าง bucket ชื่อ `issue-images`
5. เปิด Public bucket และกำหนด policy ตามที่ระบบใช้งาน
6. ตั้งค่าไฟล์และให้จำกัดรูปภาพขนาดไม่เกิน 5 MB

## รันในเครื่อง

### 1. ติดตั้ง Backend

```powershell
cd backend
npm install
```

สร้างไฟล์ `backend/.env`:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
JWT_SECRET="replace-with-a-long-random-secret"
SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_SECRET_KEY="<server-secret-key>"
PORT=4000
FRONTEND_URL=http://localhost:5173
```

`SUPABASE_SECRET_KEY` เป็น key ฝั่ง server เท่านั้น ห้ามใช้ใน Frontend และห้าม commit ค่าจริง

### 2. เตรียม Prisma และฐานข้อมูล

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
```

คำสั่ง seed จะสร้างหมวดหมู่มาตรฐานเสมอ แต่จะไม่สร้างบัญชีหรือรายงานตัวอย่างถ้าไม่ได้ตั้ง `SEED_DEMO_DATA=true`

เพื่อสร้างข้อมูลตัวอย่าง:

```powershell
$env:NODE_ENV = "development"
$env:SEED_DEMO_DATA = "true"
npm run db:seed
```

บน macOS หรือ Linux ใช้:

```bash
NODE_ENV=development SEED_DEMO_DATA=true npm run db:seed
```

### 3. เปิด Backend

```powershell
npm run dev
```

Backend จะรันที่ `http://localhost:4000`

- Health check: `http://localhost:4000/api/health`

### 4. ติดตั้งและรัน Frontend

เปิด terminal อีกหน้าต่างที่ root ของโปรเจกต์:

```powershell
cd frontend
npm install
```

สร้างไฟล์ `frontend/.env` สำหรับพัฒนาในเครื่อง:

```env
VITE_API_URL=http://localhost:4000/api
```

เพื่ออัปโหลดรูปภาพโดยตรงไป Supabase Storage ให้สร้าง `frontend/.env.local`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

จากนั้นรัน:

```powershell
npm run dev
```

Frontend จะรันที่ `http://localhost:5173`

## บัญชีตัวอย่าง

เมื่อตั้ง `SEED_DEMO_DATA=true` และรัน seed ระบบจะสร้างบัญชี:

| บทบาท | Email | Password |
| --- | --- | --- |
| Citizen | citizen@fixmycommunity.test | Password123! |
| Staff | staff@fixmycommunity.test | Password123! |
| Admin | admin@fixmycommunity.test | Password123! |

บัญชีตัวอย่างควรใช้เฉพาะ development เท่านั้น

## คำสั่งที่มี

### Backend

```bash
npm --prefix backend run dev
npm --prefix backend run build
npm --prefix backend run db:generate
npm --prefix backend run db:migrate
npm --prefix backend run db:deploy
npm --prefix backend run db:seed
npm --prefix backend run db:studio
```

### Frontend

```bash
npm --prefix frontend run dev
npm --prefix frontend run build
npm --prefix frontend run preview
```

## Deploy บน Vercel

1. Import repository บน Vercel
2. ให้ Root Directory เป็น root ของ repository ไม่เลือก `frontend/` หรือ `backend/`
3. เพิ่ม Environment Variables สำหรับ Production และ Preview:

| ตัวแปร | ใช้สำหรับ |
| --- | --- |
| `DATABASE_URL` | Prisma และ pooled PostgreSQL connection |
| `DIRECT_URL` | Prisma migration |
| `JWT_SECRET` | ลงชื่อและตรวจสอบ JWT |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-side Supabase secret |
| `SUPABASE_PUBLISHABLE_KEY` | Public key สำหรับ build ของ Frontend |

4. สร้าง bucket `issue-images` และตั้งค่า Storage policy
5. Deploy โดยใช้ `vercel.json`

ก่อน deploy ครั้งแรก ให้รัน migration:

```powershell
npm --prefix backend run db:deploy
```

Vercel จะ build Frontend และ route คำขอ `/api/*` ไปยัง Express API บนโดเมนเดียวกัน จึงไม่จำเป็นต้องตั้ง `VITE_API_URL` สำหรับ production
