# THE FORGE · TaskVault — Tugas Pekan 11, 13 & 14 (JWT Auth, Gemini AI & Production Deployment)

Aplikasi web manajemen tugas pribadi (**THE FORGE · TaskVault**, tema visual Dark Forge obsidian & ember) dengan fitur CRUD penuh pada resource `tasks` yang diproteksi **JWT Authentication + Keamanan Dasar (Pekan 11)**, diperkaya **AI Forge Assistant berbasis Google Gemini API + *Human-in-the-Loop* (Pekan 13)**, dan telah di-deploy ke **Production Full-Stack (Pekan 14)**.

## Tautan Production Aktif (Pekan 14)
- **Frontend (Vercel Edge CDN):** https://taskvault-forge-web.vercel.app
- **Backend API (Vercel Serverless):** https://taskvault-forge-api.vercel.app/api/health
- **Database Production:** Neon Serverless PostgreSQL 17 (`aws-ap-southeast-1`, migrasi eksplisit via `npm run migration:run`, `synchronize: false`)
- **Laporan Pekan 14 (PDF / Word):** `docs/Laporan_Tugas14_Deployment_FullStack.pdf` & `docs/Laporan_Tugas14_Deployment_FullStack.docx`

## Tech Stack
- **Backend**: NestJS + TypeScript + TypeORM (`backend/`)
- **Frontend**: React 19 + Vite + TypeScript (`frontend/`)
- **Database**: PostgreSQL (`database/schema.sql`)
- **AI Provider (Pekan 13)**: Google Gemini API (`gemini-2.5-flash`) — dipanggil eksklusif dari sisi server (`backend/src/ai/`)

---

## Fitur Keamanan & Autentikasi (Pekan 11)

1. **Hashing Password dengan `bcrypt`** (`backend/src/auth/auth.service.ts`)
   - Password di-hash menggunakan `bcryptjs` (`salt rounds = 12`) dan kolom `password` pada `User` diset `select: false`.
2. **Penerbitan JWT & Header `Authorization: Bearer <token>`** (`backend/src/auth/auth.service.ts`, `frontend/src/api/client.ts`)
   - `POST /api/auth/login` menerbitkan `accessToken` JWT yang dilampirkan otomatis pada endpoint privat (`/api/tasks`, `/api/auth/profile`, `/api/ai/task-draft`).
3. **Proteksi Endpoint Privat dengan `JwtAuthGuard`** (`backend/src/auth/jwt-auth.guard.ts`, `backend/src/auth/jwt.strategy.ts`)
   - Request tanpa token atau dengan token tidak valid otomatis ditolak dengan **HTTP 401 Unauthorized**.
4. **Security Headers (`helmet`)** (`backend/src/main.ts`)
   - Memasang header `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Strict-Transport-Security`, dan menghapus `X-Powered-By`.
5. **Rate Limiting (`@nestjs/throttler`)** (`backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts`, `backend/src/ai/ai.controller.ts`)
   - Login dibatasi **5 percobaan / 60 detik** dan endpoint AI dibatasi **10 percobaan / 60 detik** per IP (**HTTP 429 Too Many Requests**).
6. **Mitigasi Ancaman Web (SQL Injection, XSS, CSRF)**
   - Parameterized queries TypeORM, validasi DTO ketat (`ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`), auto-escaping React JSX + CSP, serta autentikasi berbasis Bearer header dengan CORS ketat.

---

## Fitur Integrasi AI Berbasis API (Pekan 13)

Rancangan tertulis lengkap beserta diagram arsitektur & *trust boundary* tersedia pada [docs/Rancangan_Arsitektur_AI_Pekan13.md](./docs/Rancangan_Arsitektur_AI_Pekan13.md), dan laporan lengkap PDF pada `docs/Laporan_Tugas13_Integrasi_AI_API.pdf`.

1. **Endpoint AI Terproteksi (`POST /api/ai/task-draft`)** (`backend/src/ai/`)
   - Mengubah catatan teks bebas bahasa alami (5–600 karakter) menjadi draf form tugas terstruktur (`title`, `description`, `category`, `priority`, `status`, `dueDate`).
   - `GEMINI_API_KEY` disimpan **hanya di `backend/.env`** (tidak pernah muncul di kode frontend maupun repository Git) dan dikirim melalui HTTP header `x-goog-api-key`.
   - Diproteksi `JwtAuthGuard`, `@Throttle(10/menit)`, dan validasi input `GenerateTaskDraftDto`.
2. **Normalisasi Output & Fallback (`normalizeTaskDraft()`)** (`backend/src/ai/ai.normalizer.ts`)
   - Mem-parse JSON keluaran model secara defensif, menghapus field asing (*strict whitelist*), membersihkan tag HTML/script & karakter kontrol, memvalidasi enum (`category`, `priority`, `status`) serta keabsahan kalender `dueDate`, mendeteksi percobaan *prompt injection*, dan memberi nilai fallback aman.
3. **Integrasi Frontend *Human-in-the-Loop*** (`frontend/src/components/AiDraftPanel.tsx`, `TaskModal.tsx`, `Dashboard.tsx`)
   - Hasil AI **hanya mengisi form modal sebagai draf sementara** (`Draf · Belum Tersimpan`) dan **tidak otomatis disimpan ke PostgreSQL**. Pengguna tetap meninjau/mengedit lalu menekan **"Konfirmasi & Simpan Tugas"** (`POST /api/tasks`).
4. **Penanganan Kegagalan yang Aman (*Graceful Degradation*)**
   - Saat API key dimatikan/rusak, backend membalas **HTTP 503** (`AI_PROVIDER_AUTH_ERROR`) dengan pesan jelas tanpa crash dan tanpa membocorkan rahasia; UI tetap stabil dan menawarkan opsi *Isi Form Manual*.

---

## Struktur Direktori

```text
Tugas11WEB/
├── backend/
│   └── src/
│       ├── ai/                 # Modul Gemini AI (Controller, Service, Normalizer, DTO)
│       ├── auth/               # JWT Auth, bcrypt, JwtAuthGuard
│       ├── tasks/              # CRUD Tasks + isolasi userId
│       └── users/              # Entity & service User
├── frontend/
│   └── src/
│       ├── api/client.ts       # authApi, tasksApi, aiApi (tanpa API key)
│       └── components/         # AuthPage, Dashboard, AiDraftPanel, TaskModal, Navbar
├── database/
│   └── schema.sql              # Skema PostgreSQL (users, tasks, constraints, indexes)
├── docs/
│   ├── Rancangan_Arsitektur_AI_Pekan13.md
│   ├── Laporan_Tugas13_Integrasi_AI_API.pdf
│   ├── Laporan_Tugas11_JWT_Auth_Keamanan_Dasar.pdf
│   └── images/                 # Diagram arsitektur & tangkapan layar pengujian
├── docker-compose.yml          # Opsional: container PostgreSQL
└── README.md
```

---

## Cara Menjalankan Aplikasi

### 1. Siapkan Database PostgreSQL
Buat database `tugas11_taskvault` di PostgreSQL lokal Anda (atau jalankan `docker compose up -d`), lalu jalankan `database/schema.sql`:

```sql
CREATE DATABASE tugas11_taskvault;
```

### 2. Jalankan Backend (NestJS)
```bash
cd backend
cp .env.example .env
# Edit backend/.env: sesuaikan koneksi PostgreSQL & isi GEMINI_API_KEY
npm install
npm run start:dev
```
Backend berjalan di `http://localhost:3001/api`.

### 3. Jalankan Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

---

## Daftar Endpoint API

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Cek status server & security headers |
| `POST` | `/api/auth/register` | Publik (Rate limit 10/mnt) | Registrasi akun baru (hash bcrypt) |
| `POST` | `/api/auth/login` | Publik (Rate limit 5/mnt) | Login & dapatkan `accessToken` JWT |
| `GET` | `/api/auth/profile` | **Privat (JWT Bearer)** | Lihat profil pengguna yang login |
| `GET` | `/api/tasks` | **Privat (JWT Bearer)** | Ambil daftar tugas milik pengguna |
| `GET` | `/api/tasks/:id` | **Privat (JWT Bearer)** | Detail satu tugas |
| `POST` | `/api/tasks` | **Privat (JWT Bearer)** | Buat tugas baru (termasuk pasca konfirmasi draf AI) |
| `PATCH` | `/api/tasks/:id` | **Privat (JWT Bearer)** | Perbarui tugas / status tugas |
| `DELETE` | `/api/tasks/:id` | **Privat (JWT Bearer)** | Hapus tugas |
| `POST` | `/api/ai/task-draft` | **Privat (JWT Bearer, 10/mnt)** | Ubah teks bebas menjadi draf tugas terstruktur via Gemini AI (*stateless*, tidak menulis DB) |
