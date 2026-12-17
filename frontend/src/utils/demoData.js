// ข้อมูลตัวอย่าง (Demo Data) แยกชัดเจนสำหรับแสดงตัวอย่างกราฟและตารางเท่านั้น
// ไม่ใช่ผลการวิเคราะห์จริงจากฐานข้อมูล

export const DEMO_DASHBOARD_STATS = [
  {
    id: 'total-files',
    label: 'ไฟล์ที่วิเคราะห์ทั้งหมด',
    value: 148,
    delta: '+18 ไฟล์ในสัปดาห์นี้',
    tone: 'primary',
    isDemo: true,
  },
  {
    id: 'images-analyzed',
    label: 'ไฟล์ภาพที่วิเคราะห์',
    value: 64,
    delta: '43.2% ของงานทั้งหมด',
    tone: 'primary',
    isDemo: true,
  },
  {
    id: 'audio-analyzed',
    label: 'ไฟล์เสียงที่วิเคราะห์',
    value: 39,
    delta: '26.4% ของงานทั้งหมด',
    tone: 'secondary',
    isDemo: true,
  },
  {
    id: 'hidden-detected',
    label: 'สัญญาณข้อมูลซ่อนที่ตรวจพบ',
    value: 27,
    delta: 'รอผู้วิเคราะห์ตรวจสอบยืนยัน',
    tone: 'warning',
    isDemo: true,
  },
]

export const DEMO_ANALYSIS_SERIES_7D = [
  { day: 'จ.', images: 8, audio: 5, forensics: 6, cipher: 11 },
  { day: 'อ.', images: 11, audio: 4, forensics: 8, cipher: 14 },
  { day: 'พ.', images: 7, audio: 9, forensics: 5, cipher: 9 },
  { day: 'พฤ.', images: 13, audio: 6, forensics: 10, cipher: 16 },
  { day: 'ศ.', images: 9, audio: 7, forensics: 7, cipher: 12 },
  { day: 'ส.', images: 10, audio: 5, forensics: 6, cipher: 15 },
  { day: 'อา.', images: 6, audio: 3, forensics: 3, cipher: 8 },
]

export const DEMO_FILE_TYPE_DISTRIBUTION = [
  { name: 'ไฟล์ภาพ (PNG/JPG/BMP)', value: 64, color: '#38BDF8' },
  { name: 'ไฟล์เสียง (WAV/FLAC/MP3)', value: 39, color: '#8B5CF6' },
  { name: 'ไบนารี / ตรวจไฟล์เชิงลึก', value: 28, color: '#22C55E' },
  { name: 'การตรวจข้อมูลซ่อน (Stego)', value: 17, color: '#F59E0B' },
]

export const DEMO_RECENT_HISTORY = [
  {
    id: 'demo-001',
    filename: 'ctf_challenge_04.png',
    file_type: 'image/png',
    file_size: 482310,
    analysis_type: 'วิเคราะห์ภาพ (LSB)',
    status: 'signal_flagged',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    created_at: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-002',
    filename: 'beacon_transmission.wav',
    file_type: 'audio/wav',
    file_size: 1420800,
    analysis_type: 'วิเคราะห์เสียง (รหัสมอร์ส)',
    status: 'completed',
    sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    created_at: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-003',
    filename: 'evidence_archive.jpg',
    file_type: 'image/jpeg',
    file_size: 912440,
    analysis_type: 'นิติวิทยาศาสตร์ไฟล์',
    status: 'signal_flagged',
    sha256: '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
    created_at: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-004',
    filename: 'radio_intercept.flac',
    file_type: 'audio/flac',
    file_size: 3251000,
    analysis_type: 'วิเคราะห์เสียง (Spectrogram)',
    status: 'completed',
    sha256: '4e07408562bedb8b60ce05c1decfe3ad16b72230967de01f640b7e4729b49fce',
    created_at: new Date(Date.now() - 1000 * 60 * 260).toISOString(),
    isDemo: true,
  },
  {
    id: 'demo-005',
    filename: 'payload_sample.bmp',
    file_type: 'image/bmp',
    file_size: 2048054,
    analysis_type: 'ตรวจข้อมูลซ่อน (Stego)',
    status: 'clean_no_match',
    sha256: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    created_at: new Date(Date.now() - 1000 * 60 * 410).toISOString(),
    isDemo: true,
  },
]

export const DEMO_RECENT_ACTIVITIES = [
  {
    id: 'act-1',
    type: 'สแกนบิต LSB',
    description: 'ดึงลำดับบิต RGB LSB 1-bit จากไฟล์ ctf_challenge_04.png (ข้อมูลตัวอย่าง)',
    severity: 'warning',
    timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    isDemo: true,
  },
  {
    id: 'act-2',
    type: 'ถอดรหัสมอร์ส',
    description: 'ตรวจพบจังหวะสัญญาณเสียงโทนเดี่ยวใน beacon_transmission.wav (ข้อมูลตัวอย่าง)',
    severity: 'info',
    timestamp: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
    isDemo: true,
  },
  {
    id: 'act-3',
    type: 'ข้อมูลต่อท้ายไฟล์',
    description: 'พบไบต์ต่อท้ายหลังเครื่องหมายจบไฟล์ JPEG (FF D9) ใน evidence_archive.jpg (ข้อมูลตัวอย่าง)',
    severity: 'warning',
    timestamp: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    isDemo: true,
  },
  {
    id: 'act-4',
    type: 'ตรวจสอบแฮชไฟล์',
    description: 'คำนวณค่าแฮช SHA-256 และ MD5 ของ radio_intercept.flac สำเร็จ (ข้อมูลตัวอย่าง)',
    severity: 'success',
    timestamp: new Date(Date.now() - 1000 * 60 * 260).toISOString(),
    isDemo: true,
  },
]
