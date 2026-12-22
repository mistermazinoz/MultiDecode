# MultiDecode — Portfolio & Internship Interview Summary

> **Multimedia Digital Forensics & Decoder Web Platform**
> แพลตฟอร์มวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลสำหรับไฟล์ภาพ ไฟล์เสียง ข้อมูลที่ซ่อนอยู่ (Steganography) การถอดรหัสข้อความ และตรวจสอบโครงสร้างไฟล์เชิงลึก โดยใช้ Open-Source Libraries 100% และไม่พึ่ง AI API ภายนอก (ต้นทุนการรัน = 0 บาท)

---

## 1. ข้อมูลโปรเจกต์และลิงก์สำหรับแนบผลงาน

| รายการ | รายละเอียด |
| :--- | :--- |
| **ชื่อโปรเจกต์** | MultiDecode — Multimedia Digital Forensics & Decoder |
| **Live Website (Frontend)** | https://multi-decode.vercel.app/ |
| **Backend API (FastAPI)** | https://multidecode-api.onrender.com |
| **API Documentation (Swagger)** | https://multidecode-api.onrender.com/docs |
| **GitHub Repository** | https://github.com/mistermazinoz/MultiDecode |
| **กลุ่มผู้ใช้เป้าหมาย** | นักศึกษาด้าน Cybersecurity, ผู้เข้าแข่งขัน CTF, ผู้เรียน Digital Forensics และผู้เข้าแข่งขัน Hackathon |

---

## 2. สถาปัตยกรรมระบบ (System Architecture)

```mermaid
flowchart LR
    U["ผู้ใช้ (Browser)"] --> FE["React + Vite + Tailwind v4\n(Vercel)"]
    FE -->|"HTTPS REST API\n(CORS Restricted)"| BE["Python FastAPI\n(Render)"]
    BE --> IMG["Pillow + NumPy\n(EXIF / LSB / Hex)"]
    BE --> AUD["Librosa + SoundFile + SciPy\n(Waveform / STFT / Morse / LSB)"]
    BE --> FOR["Static Binary Engine\n(Magic Bytes / Entropy / EOF)"]
    BE -->|"Backend Only\n(SQLAlchemy + Psycopg / REST)"| DB["Supabase PostgreSQL\n(analysis_history, decoded_results, activity_logs)"]
```

**หลักการออกแบบด้านความปลอดภัย:**
- Frontend **ไม่เชื่อมต่อ Database โดยตรง** และไม่เก็บ Secret Key ของฐานข้อมูล
- ทุกไฟล์ที่อัปโหลดถูกอ่านเป็นข้อมูลดิบแบบ Read-Only เท่านั้น **ไม่มีการรันไฟล์ที่อัปโหลด**
- มีการจำกัดขนาดไฟล์แบบ Streaming, Sanitize ชื่อไฟล์ป้องกัน Path Traversal, ลบ Temporary Files ทันทีหลังวิเคราะห์ และซ่อน Stack Trace จากผู้ใช้ผ่าน Global Exception Handler

---

## 3. Technology Stack

### Frontend
- **Core:** React 19, Vite, JavaScript (ES Modules), React Router DOM
- **UI & Visualization:** Tailwind CSS v4, Lucide React, Recharts
- **UX Highlights:** ภาษาไทยเต็มรูปแบบ, ระบบสลับโหมดมืด/สว่าง (Dark/Light Mode พร้อม `localStorage` และสคริปต์ป้องกันจอกะพริบ), หน้าโหลดโมดูลแบบ Forensic Scanner, Route-level Code Splitting (`React.lazy` + `Suspense`), Toast Notifications, Confirm Dialogs, Drag & Drop Validation

### Backend & Forensics Processing
- **API Framework:** Python 3.12, FastAPI, Uvicorn, Pydantic, python-multipart
- **Image Processing:** Pillow, OpenCV, NumPy
- **Audio Processing:** Librosa, SoundFile, SciPy, NumPy
- **Database & Persistence:** Supabase PostgreSQL, SQLAlchemy, Psycopg (`psycopg[binary]`), SQL Migration (`001_initial_schema.sql`), Backend REST Adapter
- **Testing:** Pytest, Starlette/FastAPI `TestClient` (`httpx2`)

### Deployment & DevOps
- **Version Control:** Git, GitHub
- **Hosting:** Vercel (Frontend SPA + `vercel.json` rewrites), Render (Python FastAPI Backend), Supabase (Managed PostgreSQL)

---

## 4. ฟีเจอร์เด่นที่พัฒนาและใช้งานได้จริง

1. **Overview Dashboard & Real-Time Health Monitoring**
   - ดึงสถิติจริงจากฐานข้อมูล (`GET /api/dashboard/stats`) แสดงกราฟ 7 วันล่าสุด, สัดส่วนประเภทไฟล์, ประวัติและกิจกรรมล่าสุด
   - ตรวจสอบสถานะการเชื่อมต่อ Backend (`/api/health`) พร้อมวัดค่า Latency แบบเรียลไทม์
   - แยก **ข้อมูลจริง (Supabase)** ออกจาก **ข้อมูลตัวอย่าง (Demo Preview)** อย่างชัดเจนด้วยป้ายกำกับ
2. **Image Analysis (`POST /api/image/analyze`)**
   - รองรับ `PNG, JPG, JPEG, BMP, TIFF, WEBP`
   - ตรวจสอบขนาดภาพ, โหมดสี, EXIF/GPS Metadata, PNG Text Chunks, ค่าแฮช `SHA-256` & `MD5`, Hex Viewer
   - ดึงข้อมูล **LSB Steganography** แบบ Vectorized NumPy เลือก Channel (`R, G, B, A`), Bit Depth (`1-bit / 2-bit`) และ Bit Order (`MSB-first / LSB-first`) พร้อมแสดงสัดส่วนบิต 0/1 และข้อจำกัดการตรวจจับอย่างตรงไปตรงมา
3. **Audio Analysis (`POST /api/audio/analyze`)**
   - รองรับ `WAV, MP3, FLAC, OGG` พร้อมเครื่องเล่นเสียงในตัว
   - สร้างกราฟ **Waveform Envelope**, เรนเดอร์ภาพ **STFT Frequency Spectrogram (PNG)** ให้ดาวน์โหลดได้, ตรวจ Duration / Sample Rate / Channels / Bit Depth
   - **Audio Morse Code Decoder:** ตรวจจับความถี่หลักด้วย FFT, กรองสัญญาณด้วย Butterworth Band-pass Filter, แยกจังหวะ Dot/Dash และถอดรหัสเป็นข้อความอัตโนมัติ
   - **Audio PCM LSB Extractor:** ดึงบิต LSB จากตัวอย่างเสียง 16-bit PCM พร้อมคำเตือนกรณีไฟล์แบบ Lossy (MP3/OGG)
4. **Steganography Inspector (`/api/steganography/*`)**
   - พื้นที่ทำงานเฉพาะสำหรับตรวจ Image & Audio LSB แยกสถานะ `candidate_signal` ออกจากการยืนยันข้อมูลลับจริง เพื่อความถูกต้องเชิงนิติวิทยาศาสตร์
5. **Cipher Decoder (`/api/cipher/*`)**
   - รองรับครบ 9 อัลกอริทึม: `Base64`, `Binary (8-bit)`, `Hexadecimal`, `ASCII Decimal`, `ROT13`, `Caesar Cipher` (พร้อมโหมด **Brute-Force สแกนครบ 25 Shift**), `XOR Cipher`, `URL Encoding`, `Morse Code`
   - รองรับภาษาไทย/Unicode (UTF-8), โหลดตัวอย่างอัตโนมัติ, สลับฝั่ง Input/Output, คัดลอก และ Validation ครบถ้วน
6. **Digital File Forensics (`POST /api/forensics/analyze`)**
   - ตรวจ **File Signature จาก Magic Bytes จริง** โดยไม่เชื่อถือแค่นามสกุลไฟล์ และแจ้งเตือนเมื่อพบ **Extension Mismatch**
   - คำนวณ **Shannon Entropy (0–8 bits/byte)** ช่วยบ่งชี้ไฟล์ที่ถูกบีบอัดหรือเข้ารหัส
   - ตรวจ **Header/Footer 64 Bytes**, **Printable Strings Triage**, **Hexadecimal Viewer**, และตรวจจับ **Appended / Trailing Data (Polyglot)** หลังเครื่องหมายจบไฟล์ (`PNG IEND`, `JPEG FF D9`, `PDF %%EOF`, `ZIP EOCD`, `BMP/RIFF size`) พร้อมตรวจ Signature ของข้อมูลที่ต่อท้าย
7. **Analysis History & Supabase Persistence (`/api/history`)**
   - บันทึกประวัติลง 3 ตาราง (`analysis_history`, `decoded_results` JSONB + FK `ON DELETE CASCADE`, `activity_logs`) ค้นหา กรอง ดูรายละเอียด และลบข้อมูลได้จริงผ่าน Backend

---

## 5. โจทย์เทคนิคที่แก้ได้จริง (Talking Points สำหรับตอบสัมภาษณ์)

### 1) การดึงบิต LSB จากภาพขนาดใหญ่ให้เร็วโดยไม่ค้าง (Vectorized NumPy)
- **ปัญหา:** การวนลูป Python ทีละพิกเซลเพื่อดึงบิต LSB จากภาพความละเอียดสูงช้ามากและกิน CPU
- **วิธีแก้:** แปลงภาพเป็น NumPy `uint8` array แล้วคำนวณจำนวนพิกเซลขั้นต่ำที่ต้องใช้ตาม `max_bytes`, ใช้ bitwise operation (`& 1`) และ `np.packbits(..., bitorder=...)` ทำให้ประมวลผลจบภายในไม่กี่มิลลิวินาที

### 2) การถอดรหัส Morse Code จากไฟล์เสียงจริงโดยไม่ใช้ AI
- **ปัญหา:** ไฟล์เสียงแต่ละไฟล์มีโทนความถี่ (Hz) และความเร็ว (WPM) ไม่เท่ากัน และอาจมีสัญญาณรบกวน
- **วิธีแก้:** ใช้ FFT (`np.fft.rfft`) หาความถี่พาหะเด่นในช่วง 200–4000 Hz จากนั้นกรองด้วย 4th-order Butterworth Band-pass (`scipy.signal.sosfiltfilt`) สร้าง RMS Envelope ทุก 5ms แล้วทำ Run-Length Encoding แยกความยาว Dot/Dash และช่องว่างระหว่างตัวอักษร/คำแบบปรับค่าตามไฟล์อัตโนมัติ

### 3) การตรวจจับไฟล์ปลอมนามสกุลและ Polyglot (Appended Data Detection)
- **ปัญหา:** ในโจทย์ CTF และงาน Forensics มักมีการเปลี่ยนนามสกุลไฟล์หลอก หรือต่อไฟล์ ZIP/ข้อความซ่อนไว้หลังจุดจบไฟล์ภาพ
- **วิธีแก้:** สร้างฐานข้อมูล Magic Bytes เพื่อระบุ MIME จริงจากเนื้อหาไฟล์ และตรวจสอบตำแหน่ง EOF ของแต่ละฟอร์แมต (เช่น `IEND + CRC` ของ PNG หรือ `FF D9` ของ JPEG) หากมีไบต์ส่วนเกินจะนำส่วนเกินนั้นไปตรวจ Signature ซ้ำอีกครั้งเพื่อระบุชนิดของไฟล์ที่ซ่อนต่อท้าย

### 4) Bug จริงจากการใช้งาน: ชื่อไฟล์ยาว/ภาษาไทยถูกตัดนามสกุลเป็น `.none`
- **ปัญหา:** ช่วงทดสอบใช้งานจริง พบว่าชื่อไฟล์ภาพที่ยาวเกิน 180 ตัวอักษรถูกตัดสตริงตรงๆ จน `.png` หาย และ Backend แจ้ง `Unsupported file extension '.none'`
- **วิธีแก้:** แก้ `sanitize_filename` ให้แยก `stem` และ `suffix` ด้วย `os.path.splitext` ก่อนตัดความยาวเฉพาะส่วนชื่อไฟล์เพื่อรักษานามสกุลไว้เสมอ พร้อมเพิ่ม Magic-Byte Fallback กรณีไฟล์ไม่มีนามสกุล และเขียน Automated Unit Test ป้องกันการเกิดซ้ำ (Regression Test)

### 5) การลดขนาด Production Bundle และแก้ปัญหา Deploy แยก Frontend/Backend
- **ปัญหา:** ไลบรารีกราฟ Recharts ทำให้ JavaScript Bundle เริ่มต้นใหญ่กว่า 820 kB และการ Deploy SPA บน Vercel มีปัญหา 404 เมื่อกดรีเฟรชหน้าย่อย รวมถึงปัญหา CORS กับ Backend บน Render
- **วิธีแก้:** ทำ Route-level Code Splitting ด้วย `React.lazy` + `Suspense` ลด Main Bundle เหลือ ~305 kB (~96 kB gzipped), เพิ่ม `frontend/vercel.json` สำหรับ SPA Rewrites, และจัดการ `CORS_ORIGINS` + Secrets ผ่าน Environment Variables อย่างปลอดภัย

### 6) Automated Testing โดยไม่ปนเปื้อนฐานข้อมูลจริง
- **ปัญหา:** ต้องการทดสอบ API อัปโหลดไฟล์จริง (PNG LSB, WAV Morse, Polyglot, History CRUD) แต่ห้ามใส่ข้อมูลทดสอบลง Supabase Production
- **วิธีแก้:** เขียน `pytest` จำนวน 17 เคสที่สร้างไฟล์ทดสอบ PNG/WAV/Polyglot ขึ้นแบบ Programmatic ในหน่วยความจำ และใช้ `monkeypatch` แยก environment ออกจาก Supabase จริง ทำให้รันเทสซ้ำได้อย่างปลอดภัย (`17/17 passed`)

---

## 6. ตัวอย่าง Bullet Points สำหรับใส่ใน Resume

### เวอร์ชันภาษาอังกฤษ (แนะนำสำหรับ Resume สาย Tech / Software / Security)

**MultiDecode — Multimedia Digital Forensics & Decoder Platform** | *React, Vite, Tailwind CSS, FastAPI, Python, Supabase*
- Built a full-stack digital forensics web platform for analyzing images, audio, steganography bit-planes, classical ciphers, and binary file structures using open-source libraries with zero external AI API costs.
- Engineered deterministic media analysis pipelines in FastAPI using Pillow, NumPy, Librosa, SoundFile, and SciPy — including vectorized RGB/Alpha LSB extraction, STFT spectrogram PNG rendering, FFT-based audio Morse code decoding, and magic-byte/EOF polyglot detection.
- Hardened file upload security with streaming size enforcement, path-traversal filename sanitization, isolated temporary-file cleanup, read-only static inspection, and backend-only Supabase PostgreSQL persistence (`analysis_history`, `decoded_results` JSONB, `activity_logs`).
- Optimized frontend performance via route-level `React.lazy` code splitting (reducing main bundle from 821 kB to ~305 kB), added Dark/Light theme support, and authored a 17-case automated `pytest` suite covering codecs, forensics pipelines, and malformed-file edge cases.

### เวอร์ชันภาษาไทย (สำหรับ Resume หรือ Portfolio ภาษาไทย)

**MultiDecode — แพลตฟอร์มวิเคราะห์นิติวิทยาศาสตร์ดิจิทัลและถอดรหัสมัลติมีเดีย** | *React, Vite, Tailwind CSS, FastAPI, Python, Supabase*
- พัฒนาเว็บแอปพลิเคชัน Full-Stack สำหรับวิเคราะห์ไฟล์ภาพ ไฟล์เสียง ข้อมูลซ่อน (Steganography) ถอดรหัสข้อความ 9 รูปแบบ และตรวจสอบโครงสร้างไฟล์เชิงลึกด้วย Open-Source Libraries โดยไม่พึ่ง AI API ภายนอก
- พัฒนาเอนจินวิเคราะห์สื่อบน FastAPI ด้วย Pillow, NumPy, Librosa, SoundFile และ SciPy เช่น การดึงบิต LSB แบบ Vectorized, สร้างภาพ STFT Spectrogram, ถอดรหัส Morse Code จากสัญญาณเสียงด้วย FFT/Band-pass Filter และตรวจจับไฟล์ซ้อน (Appended Data) จาก Magic Bytes และ EOF Markers
- ออกแบบระบบความปลอดภัยครบวงจร: อ่านไฟล์แบบ Read-Only โดยไม่รันไฟล์, ป้องกัน Path Traversal, จำกัดขนาดอัปโหลดแบบ Streaming, ลบไฟล์ชั่วคราวอัตโนมัติ และเชื่อมต่อฐานข้อมูล Supabase PostgreSQL ผ่าน Backend เท่านั้น
- ปรับปรุงประสิทธิภาพ Frontend ด้วย `React.lazy` Code Splitting (ลดขนาด Main Bundle จาก 821 kB เหลือ ~305 kB), รองรับโหมดมืด/สว่าง, Deploy ใช้งานจริงบน Vercel + Render + Supabase พร้อม Automated Test (`pytest`) ผ่านครบ 17 เคส

---

## 7. สคริปต์แนะนำตัวโปรเจกต์ 30 วินาที (Elevator Pitch)

> "MultiDecode เป็นเว็บแพลตฟอร์ม Digital Forensics ที่ผมพัฒนาขึ้นสำหรับช่วยนักศึกษาด้าน Cybersecurity และผู้เล่น CTF วิเคราะห์ไฟล์ภาพ ไฟล์เสียง ข้อมูลที่ซ่อนอยู่ และถอดรหัสข้อความในที่เดียว โดยไม่ใช้ AI API ภายนอกครับ ฝั่ง Frontend ใช้ React + Vite Deploy บน Vercel ส่วนฝั่ง Backend ใช้ Python FastAPI บน Render เพื่อประมวลผลจริงด้วย Pillow, Librosa, SciPy และ NumPy ทั้งการดึง EXIF/LSB, สร้าง Spectrogram, ถอดรหัสมอร์สจากคลื่นเสียง ไปจนถึงการตรวจ Magic Bytes และข้อมูลที่ต่อท้ายไฟล์ แล้วเก็บประวัติการวิเคราะห์ลง Supabase PostgreSQL ผ่าน Backend อย่างปลอดภัยครับ"

---

## 8. แนวคำถามสัมภาษณ์ที่มักเจอ & แนวทางตอบ

1. **ทำไมไม่ให้ Frontend เชื่อม Supabase โดยตรง?**
   - เพราะต้องการควบคุมความปลอดภัยของ Secret Key, รวมศูนย์การตรวจสอบความถูกต้องของไฟล์ (Validation) และแยก Business Logic ออกจาก Presentation Layer ให้ชัดเจน โดยมี FastAPI เป็นตัวกลางเดียวที่คุยกับฐานข้อมูล
2. **มั่นใจได้อย่างไรว่าไฟล์ที่ผู้ใช้อัปโหลดจะไม่เป็นอันตรายต่อเซิร์ฟเวอร์?**
   - ระบบออกแบบให้เป็น Static Read-Only Analysis ไม่มีการเรียก Shell หรือรันไฟล์ที่อัปโหลด มีการจำกัดขนาดไฟล์แบบ Streaming (กัน Memory Exhaustion), Sanitize ชื่อไฟล์กัน Path Traversal, ตรวจ Magic Bytes/Pillow/SoundFile ก่อนประมวลผล และใช้ `managed_temp_file` ลบไฟล์ชั่วคราวทิ้งทันทีในบล็อก `finally`
3. **ทำไมไม่ Deploy Backend บน Vercel พร้อม Frontend ไปเลย?**
   - ไลบรารีประมวลผลเสียงและภาพ (Librosa, SciPy, NumPy, OpenCV) มีขนาดใหญ่เกินขีดจำกัดของ Vercel Serverless Functions และอาจต้องใช้เวลาประมวลผลนาน จึงแยก Frontend (Static SPA) ไว้บน Vercel เพื่อความเร็ว และวาง FastAPI Backend บน Render ที่รองรับ Python Runtime ได้เต็มที่กว่า
4. **การตรวจจับ LSB ยืนยันได้ 100% ไหมว่ามีหรือไม่มีข้อมูลซ่อน?**
   - ไม่สามารถยืนยัน 100% ได้ครับ เพราะ LSB ที่เราทำเป็นแบบ Deterministic ตามช่องสีและลำดับบิตที่กำหนด หากข้อมูลถูกเข้ารหัส บีบอัด หรือภาพผ่านการบีบอัดแบบ Lossy (เช่น JPEG) ก็จะไม่ปรากฏเป็นข้อความที่อ่านได้ ดังนั้นในระบบผมจึงออกแบบให้แยกสถานะ `candidate_signal` ออกจากคำว่า "พบข้อมูลลับแน่นอน" พร้อมแสดงข้อจำกัดให้ผู้วิเคราะห์ตรวจสอบยืนยันเองครับ
