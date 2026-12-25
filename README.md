# MultiDecode

**แพลตฟอร์มวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลและถอดรหัสมัลติมีเดีย (Multimedia Digital Forensics & Decoder Platform)**

MultiDecode คือเว็บแอปพลิเคชันแบบ Full-Stack สำหรับผู้เรียนด้าน Cybersecurity, ผู้เข้าแข่งขัน CTF และงาน Digital Forensics ที่สามารถวิเคราะห์ไฟล์ภาพ ไฟล์เสียง ตรวจจับข้อมูลที่ซ่อนอยู่ (Steganography) ถอดรหัสข้อความหลายรูปแบบ และตรวจสอบโครงสร้างไฟล์ไบนารีได้จริงด้วยไลบรารี Open Source — โดย **ไม่พึ่งพา AI API ภายนอก**

> **ทดลองใช้งาน (Live Demo):** [multi-decode.vercel.app](https://multi-decode.vercel.app/)

---

## ฟีเจอร์หลัก

- **แดชบอร์ดภาพรวม (Overview Dashboard)** — แสดงสถิติการวิเคราะห์ กราฟภาพรวม สัดส่วนประเภทไฟล์ สถานะการเชื่อมต่อ Backend แบบเรียลไทม์ พร้อมโหมดมืด/สว่าง
- **วิเคราะห์ไฟล์ภาพ (Image Analysis)** — รองรับ `PNG`, `JPG/JPEG`, `BMP`, `TIFF` และ `WEBP` ตรวจสอบความละเอียด โหมดสี ข้อมูล EXIF/Chunks ค่าแฮช `SHA-256`/`MD5` ดึงข้อมูลบิต LSB ช่องสี RGB/Alpha และดูโครงสร้าง Hex
- **วิเคราะห์ไฟล์เสียง (Audio Analysis)** — รองรับ `WAV`, `MP3`, `FLAC` และ `OGG` พร้อมเครื่องเล่นเสียง กราฟ Waveform เรนเดอร์ภาพ STFT Frequency Spectrogram ถอดรหัสมอร์สจากสัญญาณเสียงด้วย FFT และตรวจบิต PCM LSB
- **ตรวจสอบข้อมูลซ่อน (Steganography Inspector)** — พื้นที่เฉพาะสำหรับดึงบิต LSB จากไฟล์ภาพและเสียง โดยแยกสัญญาณต้องสงสัยออกจากการยืนยันข้อมูลลับอย่างชัดเจน
- **ถอดรหัสข้อความ (Cipher Decoder)** — เข้ารหัสและถอดรหัสข้อความรองรับภาษาไทย/Unicode ครบ 9 อัลกอริทึม (`Base64`, `Binary`, `Hex`, `ASCII`, `ROT13`, `Caesar` พร้อมสแกนครบ 25 Shift, `XOR`, `URL` และ `Morse Code`)
- **นิติวิทยาศาสตร์ไฟล์ (Digital File Forensics)** — ตรวจสอบลายเซ็นไฟล์จริงจาก Magic Bytes ตรวจจับนามสกุลหลอก คำนวณค่า Shannon Entropy ตรวจส่วนหัว/ท้ายไฟล์ ดึงข้อความที่อ่านได้ และตรวจจับข้อมูลที่ถูกต่อท้ายไฟล์
- **ประวัติการวิเคราะห์ (Persistent History)** — บันทึกประวัติและผลลัพธ์ผ่านฝั่ง Backend ลงฐานข้อมูล PostgreSQL

---

## ภาพรวมสถาปัตยกรรมระบบ

```mermaid
flowchart LR
    Client["React + Vite SPA"] -->|"HTTPS REST API"| API["Python FastAPI Backend"]
    API --> Media["เอนจินวิเคราะห์สื่อและไฟล์\n(Pillow · OpenCV · Librosa · SciPy · NumPy)"]
    API --> DB["Managed PostgreSQL\n(เข้าถึงผ่าน Backend เท่านั้น)"]
```

---

## เทคโนโลยีที่ใช้ (Tech Stack)

| ส่วนการทำงาน | เทคโนโลยี |
| :--- | :--- |
| **Frontend** | React, Vite, JavaScript, Tailwind CSS v4, React Router DOM, Recharts, Lucide React |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic |
| **ประมวลผลภาพและเสียง** | Pillow, OpenCV, Librosa, SoundFile, SciPy, NumPy |
| **ฐานข้อมูล** | PostgreSQL (เชื่อมต่อผ่าน SQLAlchemy และ Psycopg) |
| **การทดสอบและเครื่องมือ** | Pytest, ESLint, Vite Code Splitting |

---

## จุดเด่นด้านความปลอดภัยและวิศวกรรมซอฟต์แวร์

- **จัดการไฟล์แบบ Read-Only:** ตรวจสอบขนาดไฟล์ ทำความสะอาดชื่อไฟล์ และตรวจเนื้อหาไบนารีจริงทุกครั้ง ประมวลผลผ่านไฟล์ชั่วคราวที่ลบทิ้งทันทีหลังใช้งาน และไม่มีการรันไฟล์ที่อัปโหลด
- **แยกการเข้าถึงฐานข้อมูลไว้ที่ Backend:** Frontend ไม่เชื่อมต่อฐานข้อมูลโดยตรง และไม่เปิดเผยคีย์หรือข้อมูลรับรองใดๆ ในฝั่งเบราว์เซอร์
- **การป้องกันหลายชั้น (Defense in Depth):** มีการควบคุมสิทธิ์การดำเนินการสำคัญที่ฝั่ง Backend, ระบบจำกัดอัตราคำขอ (Rate Limiting), การป้องกัน CSRF, ชุด HTTP Security Headers และชุดทดสอบอัตโนมัติ (`pytest`)

---

## การรันโปรเจกต์ในเครื่อง (Local Development)

### ความต้องการของระบบ
- Python 3.11 ขึ้นไป
- Node.js 20 ขึ้นไป

### 1. ตั้งค่า Backend
```bash
cd backend
python -m venv venv
# เปิดใช้งาน Virtual Environment จากนั้นติดตั้งแพ็กเกจ:
pip install -r requirements.txt
cp .env.example .env
# กำหนดค่า Environment Variables ใน backend/.env
uvicorn app.main:app --reload
```

### 2. ตั้งค่า Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### 3. รันการทดสอบและตรวจสอบโค้ด
```bash
# ชุดทดสอบอัตโนมัติฝั่ง Backend
cd backend && pytest -v

# ตรวจสอบ ESLint และ Build ฝั่ง Frontend
cd frontend && npm run lint && npm run build
```

---

## ข้อจำกัดความรับผิดชอบ (Disclaimer)

MultiDecode พัฒนาขึ้นเพื่อการศึกษา การแข่งขัน CTF และการวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลที่ได้รับอนุญาตเท่านั้น กรุณาตรวจสอบสิทธิ์ก่อนวิเคราะห์ไฟล์ใดๆ เสมอ
