# หมอคับ (MorKrub - AI Doctor OS Next-Gen Triage System)

แอปพลิเคชันหมอส่วนตัวอัจฉริยะ วิเคราะห์และคัดกรองอาการเบื้องต้นด้วย **Explainable AI (XAI)** รองรับโปรไฟล์ผู้ป่วย (`JJ` และ `Baby`), การสแกนวิเคราะห์ภาพถ่ายรอยโรคผิวหนังด้วย Computer Vision, คำแนะนำการดูแลตัวเองและยาเบื้องต้น, สัญญาณเตือนฉุกเฉิน (Red Flags) และระบบอ่านสรุปผลด้วยเสียงภาษาไทย (**Voice Briefing**)

## โครงสร้างไฟล์พร้อมอัปโหลดขึ้น GitHub & Vercel ทันที (Zero-Build)

- `index.html` — หน้าจอหลักของแอป **หมอคับ** พร้อมชุด Meta Tag สำหรับ PWA และ iOS/Android Home Screen
- `app.js` — ระบบประมวลผล **3-Tier Hybrid Medical Triage Engine** (ทำงานได้จริงทันที 100% ทั้งแบบ Built-in Clinical XAI Engine, Gemini API Key บนเบราว์เซอร์ และ Vercel Serverless API)
- `api/triage.js` — Vercel Serverless Function (รองรับการตั้งค่า `GEMINI_API_KEY` ใน Vercel Environment Variables)
- `manifest.json` & `site.webmanifest` — ไฟล์ตั้งค่า PWA ชื่อแอป **"หมอคับ"**
- `service-worker.js` — ระบบแคชและรองรับการติดตั้งแอปลงจอมือถือ
- `vercel.json` & `package.json` — ไฟล์กำหนดค่าสำหรับ Deploy บน Vercel โดยไม่ติดปัญหา Build Error
- `icon.svg`, `icon.png`, `favicon.ico`, `apple-touch-icon.png` และโฟลเดอร์ `icons/` — ชุดไอคอนแอป **"หมอคับ"** ครบทุกขนาด (`16x16` ถึง `512x512` และ `180x180` Super Retina HD)

## วิธีนำไปใช้งานบน GitHub และ Vercel

1. แตกไฟล์ `morkrub-github-vercel.zip` แล้วอัปโหลดไฟล์ทั้งหมดขึ้น GitHub Repository ของคุณ
2. เข้าเว็บ Vercel กด **Add New Project** แล้วเลือก Repository นี้จาก GitHub
3. กด **Deploy** ได้ทันที (ไม่ต้องตั้งค่า Build Command เพิ่มเติม เพราะเป็นสถาปัตยกรรม Zero-Build)
4. *(ตัวเลือกเสริม)* หากต้องการเชื่อมต่อ Gemini Cloud บนฝั่งเซิร์ฟเวอร์ สามารถเพิ่ม Environment Variable ชื่อ `GEMINI_API_KEY` ในหน้าตั้งค่า Vercel หรือกดปุ่ม **ตั้งค่าระบบ AI** มุมขวาบนของแอปได้ทุกเมื่อ
