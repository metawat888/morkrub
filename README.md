# หมอคับ (MorKrub v3.0 - App Store Commercial Edition)

แอปพลิเคชันหมอส่วนตัวอัจฉริยะ รุ่น **App Store Commercial Edition (v3.0)** ที่ปรับปรุงให้ผ่านเกณฑ์การตรวจสอบของ **Apple App Store Review Guidelines (หมวด Medical Apps)** และ **Google Play Store** พร้อมอัปโหลดขึ้น GitHub & Vercel ได้ทันทีโดยไม่ติดปัญหา Build Error

---

## สิ่งที่เพิ่มให้ครบตามเกณฑ์ตรวจของ Apple App Store (Medical Category)

1. **ผ่านเกณฑ์ Apple Guideline 1.4.1 (Safety — Physical Harm / Medical Apps)**:
   - มีแถบและปุ่มยอมรับ **ข้อตกลงและข้อจำกัดความรับผิดชอบทางการแพทย์ (Medical Disclaimer Consent Gate)** พร้อมข้อความแจ้งเตือนให้ปรึกษาแพทย์จริงก่อนตัดสินใจทางการแพทย์ทุกครั้ง
   - ทุกผลการวิเคราะห์โรคมี **แหล่งอ้างอิงทางการแพทย์ที่น่าเชื่อถือ (Authoritative Medical Citations)** พร้อมลิงก์คลิกเปิดดูได้จริง (เช่น กรมควบคุมโรค กระทรวงสาธารณสุข, ราชวิทยาลัยกุมารแพทย์แห่งประเทศไทย, สถาบันการแพทย์ฉุกเฉินแห่งชาติ 1669, องค์การอนามัยโลก WHO)
   - มีระบบตรวจสอบ **ประวัติการแพ้ยา (Drug Allergy Cross-Check)** และ **สัญญาณชีพ (อุณหภูมิ °C, ชีพจร BPM, ออกซิเจน SpO2%)** ร่วมในการคัดกรอง

2. **ผ่านเกณฑ์ Apple Guideline 4.2 (Minimum Functionality — ฟีเจอร์ครบระดับ Native App)**:
   - ระบบนำทาง 4 แถบแบบ Native iOS/Android รองรับ Safe-Area Insets (`env(safe-area-inset-bottom)`):
     1. **ตรวจอาการ (AI Triage & Vision Scanner)** พร้อมปุ่มพิมพ์ใบสรุปอาการส่งแพทย์
     2. **คำนวณยาเด็ก & BMI (Clinical Calculators)** คำนวณขนาดยาพาราเซตามอลไซรัปสำหรับเด็กตามน้ำหนักตัว (10–15 มก./กก./ครั้ง) และดัชนีมวลกาย/ปริมาณน้ำดื่มต่อวัน
     3. **ฉุกเฉิน 1669 & ปฐมพยาบาล (Emergency Hotline & First Aid)** ปุ่มโทรฉุกเฉิน 1669, ศูนย์พิษวิทยา 1367, สปสช. 1330, สุขภาพจิต 1323 และขั้นตอนการทำ CPR / เช็ดตัวลดไข้เด็ก
     4. **โปรไฟล์ & กฎหมาย (Profile, Allergies & Privacy Compliance)**

3. **ผ่านเกณฑ์ Apple Guideline 5.1.1 (Data Privacy & Account/Data Deletion)**:
   - มีหน้าเว็บสาธารณะสำหรับกรอกในฟอร์ม **App Store Connect** ครบทั้ง 3 ลิงก์:
     - **Privacy Policy URL**: `https://<ชื่อเว็บของคุณ>.vercel.app/privacy` (`privacy.html`)
     - **Terms of Use (EULA) URL**: `https://<ชื่อเว็บของคุณ>.vercel.app/terms` (`terms.html`)
     - **Support URL**: `https://<ชื่อเว็บของคุณ>.vercel.app/support` (`support.html`)
   - มีปุ่ม **ลบข้อมูลสุขภาพและบัญชีผู้ใช้ทั้งหมดในเครื่อง (1-Click Data Deletion)** พร้อมหน้าต่างยืนยันตามข้อบังคับ Apple Guideline 5.1.1(v)

4. **ชุดไฟล์ไอคอนและกราฟิกสำหรับส่งขึ้น App Store Connect & Google Play Console**:
   - `app-store-icon-1024x1024.png` และ `icons/app-store-icon-1024x1024.png` — ไอคอนขนาด **1024x1024 px แบบ 24-bit RGB (ไม่มีพื้นหลังโปร่งใส / No Alpha Channel)** ตามข้อกำหนดของ Apple App Store Connect
   - `icons/play-store-icon-512x512.png` — ไอคอน 512x512 px สำหรับ Google Play Store
   - `icons/play-store-feature-graphic-1024x500.png` — ภาพ Feature Graphic ขนาด 1024x500 px
   - `icons/apple-splash-1170x2532.png` — ภาพหน้าจอเริ่มต้น (Launch Splash Screen) สำหรับ iPhone

---

## ขั้นตอนการนำขึ้นขายบน Apple App Store และ Google Play Store

### ขั้นตอนที่ 1: อัปโหลดขึ้น GitHub และ Deploy บน Vercel
1. แตกไฟล์ `morkrub-github-vercel.zip` แล้วอัปโหลดทับขึ้น GitHub (`github.com/metawat888/morkrub`)
2. Vercel จะทำการ Deploy อัตโนมัติและผ่าน 100% (แก้ไข `vercel.json` เป็น `"outputDirectory": "."` และตัด `"build"` ใน `package.json` ให้เรียบร้อยแล้ว)

### ขั้นตอนที่ 2: แปลงเป็นแพ็กเกจ iOS (`.xcodeproj` / `.ipa`) และ Android (`.aab`)
คุณสามารถเลือกทำได้ 2 วิธี:

#### วิธีที่ A: ใช้ PWABuilder (เร็วที่สุด ไม่ต้องเขียนโค้ด Native เพิ่ม)
1. ไปที่เว็บไซต์ [https://www.pwabuilder.com](https://www.pwabuilder.com)
2. วาง URL ของเว็บคุณบน Vercel (เช่น `https://morkrub.vercel.app`) แล้วกด **Start**
3. กด **Package for Stores** &rarr; เลือก **iOS (App Store)** เพื่อดาวน์โหลดโปรเจกต์ Xcode พร้อมใบรับรอง หรือเลือก **Android (Google Play)** เพื่อดาวน์โหลดไฟล์ `.aab`

#### วิธีที่ B: ใช้ Capacitor CLI เปิดใน Xcode / Android Studio
ในโปรเจกต์มีไฟล์ `capacitor.config.json` (`appId: "com.metawat888.morkrub"`, `appName: "หมอคับ"`) เตรียมไว้ให้แล้ว สามารถรันคำสั่งบนเครื่อง Mac ได้เลย:
```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap add ios
npx cap sync ios
npx cap open ios
```
จากนั้นในโปรแกรม **Xcode** ให้เลือกทีม Apple Developer ของคุณ ตั้งราคาแอปใน **App Store Connect (Pricing and Availability)** แล้วกด **Product &rarr; Archive &rarr; Distribute App** เพื่อส่งขึ้นขายบน App Store ได้ทันที
