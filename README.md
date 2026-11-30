# FixMyCommunity

โปรเจกต์รวม Frontend (React + Vite) และ Backend (Express + Prisma) สำหรับ deploy เป็น Vercel project เดียว โดยใช้ Supabase/PostgreSQL เป็นฐานข้อมูล

## โครงสร้าง

- `frontend/` — React + TypeScript + Vite
- `backend/` — Express + Prisma + Supabase

## สิ่งที่ต้องเตรียม

1. Node.js 20.19+ (แนะนำ Node.js 20 LTS รุ่นล่าสุด)
2. ค่าเชื่อมต่อ Supabase/PostgreSQL และ JWT secret สำหรับ Backend

## ตั้งค่า Backend

1. เปิด Terminal ที่โฟลเดอร์ `backend`
2. ติดตั้งแพ็กเกจ:

   ```bash
   npm install
   ```

3. คัดลอก `backend/.env.example` เป็น `backend/.env` แล้วใส่ค่าจริง:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `JWT_SECRET`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `PORT=4000`
   - `FRONTEND_URL=http://localhost:5173`

4. สร้าง Prisma Client และเตรียมฐานข้อมูล:

   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

   คำสั่ง seed ปกติจะสร้าง/อัปเดตเฉพาะหมวดหมู่ ไม่สร้างบัญชีหรือรายงานตัวอย่าง หากต้องการข้อมูลตัวอย่างสำหรับพัฒนาในเครื่อง ให้ตั้ง `SEED_DEMO_DATA=true` ก่อนรันคำสั่ง (ใช้ได้เฉพาะเมื่อ `NODE_ENV` ไม่ใช่ `production`):

   ```powershell
   $env:SEED_DEMO_DATA = "true"; npm run db:seed
   ```

   ```bash
   SEED_DEMO_DATA=true npm run db:seed
   ```

5. เปิด Backend:

   ```bash
   npm run dev
   ```

Backend จะทำงานที่ `http://localhost:4000` และ Health Check ที่ `http://localhost:4000/api/health`

## ตั้งค่า Frontend

1. เปิด Terminal อีกหน้าต่างที่โฟลเดอร์ `frontend`
2. ติดตั้งแพ็กเกจ:

   ```bash
   npm install
   ```

3. ตรวจสอบ `frontend/.env` ให้มี:

   ```env
   VITE_API_URL=http://localhost:4000/api
   ```

4. เปิด Frontend:

   ```bash
   npm run dev
   ```

เปิดเว็บตาม URL ที่ Vite แสดง (ค่าเริ่มต้น `http://localhost:5173`)

## หมายเหตุ

- ไม่ได้ใส่ไฟล์ `.env` ที่มีรหัสผ่านหรือ Secret จริงมาใน ZIP เพื่อความปลอดภัย
- ต้องตั้งค่า Supabase ก่อนจึงจะใช้ข้อมูลจริงจากฐานข้อมูลได้
- หน้าแรกและแดชบอร์ดอ่านจำนวนรายงานจากฐานข้อมูลจริง; ค่าเฉลี่ยเวลาปิดงานจะแสดงเมื่อมีบันทึกการเปลี่ยนสถานะเป็น "แก้ไขแล้ว"
- การเปลี่ยนรหัสผ่านทำได้จากหน้าโปรไฟล์ โดยต้องยืนยันรหัสผ่านปัจจุบัน

## ตั้งค่า Supabase Storage สำหรับรูปภาพ

1. ใน Supabase ไปที่ **Storage → New bucket** แล้วสร้าง bucket ชื่อ `issue-images`
2. เปิด **Public bucket** เพื่อให้รูปที่แนบกับรายงานแสดงต่อผู้ใช้ได้ และกำหนดขนาดไฟล์สูงสุด `5 MB` กับ MIME types `image/jpeg`, `image/png`, `image/webp`
3. เพิ่ม `SUPABASE_URL` และ `SUPABASE_SERVICE_ROLE_KEY` ใน environment ของ Backend เท่านั้น ห้ามนำ service role key ไปใส่ใน Frontend
4. เพิ่ม `VITE_SUPABASE_URL` และ `VITE_SUPABASE_PUBLISHABLE_KEY` ใน `frontend/.env` สำหรับ local development

ระบบจะขอ signed upload URL จาก Backend แล้วอัปโหลดไฟล์จากเบราว์เซอร์ตรงไป Supabase Storage จึงไม่เก็บไฟล์ไว้บน filesystem ชั่วคราวของ Vercel

## Deploy บน Vercel (โปรเจกต์เดียว)

1. Import repository นี้บน Vercel โดยเลือก repository root เป็น Root Directory (ไม่เลือก `frontend/` หรือ `backend/`)
2. ใน **Project Settings → Environment Variables** เพิ่มค่าต่อไปนี้สำหรับ Production และ Preview:
   - `DATABASE_URL` — Supabase connection string แบบ pooled
   - `DIRECT_URL` — Supabase direct connection string สำหรับ Prisma migrations
   - `JWT_SECRET` — secret แบบสุ่มที่คาดเดายาก
   - `SUPABASE_URL` — Supabase project URL
   - `SUPABASE_SECRET_KEY` — เก็บเป็น server-side secret เท่านั้น
   - `SUPABASE_PUBLISHABLE_KEY` — public key สำหรับ build ของ Frontend
3. สร้าง bucket `issue-images` ตามขั้นตอนด้านบน
4. กด Deploy ได้เลย โดย `vercel.json` จะติดตั้ง dependencies ของทั้งสองส่วน, สร้าง Prisma Client, build frontend และ route `/api/*` ไปยัง Express Function
5. ก่อนใช้งานครั้งแรก ให้รัน migration จากเครื่องที่ตั้งค่า `DIRECT_URL` แล้ว:

   ```bash
   npm --prefix backend run db:deploy
   ```

Vercel จะให้บริการ frontend และ API บนโดเมนเดียวกัน จึงไม่ต้องตั้ง `VITE_API_URL` หรือ `FRONTEND_URL` บน Vercel สำหรับ local development ยังคงตั้ง `frontend/.env` เป็น `VITE_API_URL=http://localhost:4000/api` ได้ตามเดิม
