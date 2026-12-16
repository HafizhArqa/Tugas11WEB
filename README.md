# TaskVault — Tugas Pekan 11 (JWT Auth + Keamanan Dasar)

Aplikasi web manajemen tugas pribadi (**TaskVault**) sederhana dengan fitur CRUD penuh pada resource `tasks` yang diproteksi menggunakan **JWT Authentication** dan **Keamanan Dasar**.

## Tech Stack
- **Backend**: NestJS + TypeScript + TypeORM (`backend/`)
- **Frontend**: React 19 + Vite + TypeScript (`frontend/`)
- **Database**: PostgreSQL (`database/schema.sql`)

---

## Fitur Keamanan & Autentikasi yang Diimplementasikan

1. **Hashing Password dengan `bcrypt`** (`backend/src/auth/auth.service.ts`)
   - Password pengguna saat registrasi di-hash menggunakan `bcryptjs` (`salt rounds = 12`) sebelum disimpan ke tabel `users` di PostgreSQL, sehingga tidak pernah tersimpan dalam bentuk plaintext.
   - Kolom `password` pada entity `User` diset `select: false` agar hash password tidak pernah ikut terkirim di response API.
2. **Penerbitan JWT & Header `Authorization: Bearer <token>`** (`backend/src/auth/auth.service.ts`, `frontend/src/api/client.ts`)
   - Endpoint `POST /api/auth/login` memverifikasi password dengan `bcrypt.compare`, lalu menerbitkan JWT (`accessToken`).
   - Frontend melampirkan token tersebut di header `Authorization: Bearer <token>` pada setiap request ke endpoint privat (`/api/tasks`, `/api/auth/profile`).
3. **Proteksi Endpoint Privat dengan `JwtAuthGuard`** (`backend/src/auth/jwt-auth.guard.ts`, `backend/src/auth/jwt.strategy.ts`)
   - Seluruh endpoint CRUD `/api/tasks` dan `/api/auth/profile` dilindungi `@UseGuards(JwtAuthGuard)`.
   - Request tanpa token, token salah, atau token kedaluwarsa otomatis ditolak dengan status **HTTP 401 Unauthorized**.
4. **Security Headers (`helmet`)** (`backend/src/main.ts`)
   - Mengaktifkan middleware `helmet` untuk memasang header keamanan seperti `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Strict-Transport-Security`, serta menghapus header `X-Powered-By`.
5. **Rate Limiting pada Endpoint Login (`@nestjs/throttler`)** (`backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts`)
   - Membatasi `POST /api/auth/login` maksimal **5 percobaan per 60 detik** per IP untuk mencegah serangan *brute-force*. Percobaan ke-6 akan ditolak dengan status **HTTP 429 Too Many Requests**.
6. **Mitigasi Ancaman Web (SQL Injection, XSS, CSRF)**
   - **SQL Injection**: Seluruh query database menggunakan *parameterized queries* / *prepared statements* bawaan TypeORM (termasuk filter pencarian `ILIKE :search`), serta validasi DTO ketat via `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.
   - **XSS**: Frontend React otomatis melakukan *HTML escaping* pada seluruh rendering JSX (tanpa `dangerouslySetInnerHTML`), diperkuat dengan header `Content-Security-Policy` dan `X-Content-Type-Options: nosniff` dari Helmet.
   - **CSRF**: Token autentikasi dikirim secara eksplisit melalui header `Authorization: Bearer <token>` (bukan *cookie* otomatis browser), dipadukan dengan kebijakan CORS yang membatasi `origin` hanya ke URL frontend.

---

## Struktur Direktori

```text
Tugas11WEB/
├── backend/              # NestJS REST API (Auth, Users, Tasks CRUD)
├── frontend/             # React + Vite + TypeScript UI
├── database/
│   └── schema.sql        # Skema PostgreSQL (users, tasks, constraints, indexes)
├── docs/                 # Laporan Word/PDF & screenshot bukti pengujian
├── docker-compose.yml    # Opsional: container PostgreSQL
├── push-to-github.ps1    # Script helper upload ke GitHub
└── README.md
```

---

## Cara Menjalankan Aplikasi

### 1. Siapkan Database PostgreSQL
Buat database bernama `tugas11_taskvault` di PostgreSQL lokal Anda (atau jalankan `docker compose up -d`), lalu opsional jalankan `database/schema.sql`:

```sql
CREATE DATABASE tugas11_taskvault;
```

### 2. Jalankan Backend (NestJS)
```bash
cd backend
cp .env.example .env
# Edit backend/.env sesuai username & password PostgreSQL lokal Anda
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
| `POST` | `/api/tasks` | **Privat (JWT Bearer)** | Buat tugas baru |
| `PATCH` | `/api/tasks/:id` | **Privat (JWT Bearer)** | Perbarui tugas / status tugas |
| `DELETE` | `/api/tasks/:id` | **Privat (JWT Bearer)** | Hapus tugas |
