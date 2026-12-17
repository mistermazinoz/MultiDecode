# MultiDecode

**Multimedia Digital Forensics & Decoder Platform** built for cybersecurity students, CTF participants, and hackathon teams. Analyzes images, audio, steganography bit-planes, classical ciphers, and binary file forensics using 100% open-source libraries with **zero external AI APIs**.

## Features

- **Overview Dashboard:** Live analytics (`GET /api/dashboard/stats`), 7-day timeline, file type distribution, backend connection diagnostics, and optional explicitly-badged Demo Preview.
- **Image Analysis (`POST /api/image/analyze`):** PNG/JPG/BMP/TIFF/WEBP inspection, dimensions, color mode, EXIF tags, PNG text chunks, SHA-256 & MD5 hashes, deterministic RGB/Alpha LSB extraction, binary stream, and Hex Viewer.
- **Audio Analysis (`POST /api/audio/analyze`):** WAV/MP3/FLAC/OGG player, amplitude waveform, STFT frequency spectrogram PNG renderer, stream metadata & bit depth, automatic tonal Morse Code decoder, and 16-bit PCM LSB extraction.
- **Steganography Inspector (`/api/steganography/image/extract`, `/api/steganography/audio/extract`):** Dedicated RGB/Alpha & PCM LSB workspace separating candidate indicators from confirmed payloads.
- **Cipher Decoder (`/api/cipher/encode`, `/api/cipher/decode`, `/api/cipher/caesar/bruteforce`):** Base64, Binary, Hex, ASCII, ROT13, Caesar (+25-shift brute-force), XOR, URL encoding, and Morse Code with UTF-8 support.
- **File Forensics (`/api/forensics/analyze`):** Magic-byte signature detection, extension mismatch check, Shannon entropy, SHA-256/MD5, header/footer dumps, trailing/appended data detection, printable strings triage, and Hex Viewer.
- **Supabase PostgreSQL Integration (`/api/history`):** SQLAlchemy + Psycopg backend integration with SQL migration ([001_initial_schema.sql](backend/app/database/migrations/001_initial_schema.sql)) for `analysis_history`, `decoded_results`, and `activity_logs`. Automatically runs in live session memory when `DATABASE_URL` is unset.

## Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
.\venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm.cmd run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://127.0.0.1:8000`
- OpenAPI Docs: `http://127.0.0.1:8000/docs`

### 3. Enabling Supabase PostgreSQL (Optional)

1. Run `backend/app/database/migrations/001_initial_schema.sql` in your Supabase SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`.
3. Never commit `.env` or database credentials to Git.

## Running Automated Tests

```powershell
# Backend API & Security Suite
cd backend
.\venv\Scripts\pytest.exe -v

# Frontend Lint & Production Build
cd frontend
npm.cmd run lint
npm.cmd run build
```
