# Rancangan Arsitektur Fitur AI — Tugas Pekan 13

**Mahasiswa:** Hafizh Arqamilandri Wakhyudi (`103122400044` — Kelas `SE-08-02`)  
**Aplikasi:** THE FORGE · TaskVault (Lanjutan Tugas Pekan 11 — NestJS + React + PostgreSQL, Tema Dark Forge)  
**Fitur Baru:** AI Forge Assistant — Draf Tugas berbasis Google Gemini API (`gemini-2.5-flash`) dengan prinsip *Human-in-the-Loop*  
**Dokumen:** Rancangan tertulis sebelum implementasi kode (*Design First*)

---

## 1. Gambaran Umum Fitur AI

Pada Tugas Pekan 11, TaskVault menyediakan manajemen tugas pribadi (CRUD `/api/tasks`) yang dilindungi autentikasi JWT, *bcrypt*, Helmet, dan rate limiting. Pada Tugas Pekan 13 ini, aplikasi diperluas dengan satu fitur kecerdasan buatan (AI) yang mengubah **catatan teks bebas berbahasa alami** dari pengguna menjadi **draf form tugas terstruktur** yang siap ditinjau sebelum disimpan ke database PostgreSQL.

### Transformasi Input → Output Terstruktur

- **Input Pengguna (Teks Bebas / Unstructured Text):**
  Pengguna mengetik instruksi atau catatan singkat sehari-hari (5–600 karakter), misalnya:
  > *"Besok sore kumpul laporan praktikum keamanan web tentang OWASP LLM ke LMS, penting banget soalnya bobot gede, jangan lupa cek screenshot hasil uji dan daftar pustaka."*

- **Output Terstruktur dari Backend (`POST /api/ai/task-draft`):**
  Backend meneruskan input yang telah divalidasi ke Google Gemini API, kemudian menormalisasi ulang seluruh field keluaran model sebelum dikirim balik ke frontend sebagai **draf** (bukan data tersimpan):

| Field | Tipe | Aturan Validasi / Domain | Nilai Fallback (Jika Tidak Valid) |
| :--- | :--- | :--- | :--- |
| `title` | `string` | Wajib, 3–150 karakter, bebas tag HTML & karakter kontrol | `'Draf Tugas Baru (Perlu Ditinjau)'` |
| `description` | `string` | Opsional, maks 1000 karakter, bebas tag HTML & karakter kontrol | `''` (atau catatan peringatan sanitasi bila terdeteksi *prompt injection*) |
| `category` | `enum` | `'Kuliah' \| 'Proyek' \| 'Praktikum' \| 'Organisasi' \| 'Pribadi'` | `'Kuliah'` |
| `priority` | `enum` | `'low' \| 'medium' \| 'high'` | `'medium'` |
| `status` | `enum` | `'todo' \| 'in_progress' \| 'done'` | `'todo'` |
| `dueDate` | `string \| null` | Format valid `YYYY-MM-DD` (tanggal kalender nyata) atau `null` | `null` |

Selain objek `draft`, backend juga mengembalikan objek `meta` (`provider`, `model`, `normalized`, `fallbacksApplied`, `warnings`, `requiresUserConfirmation: true`) agar frontend dapat menampilkan transparansi apabila terjadi normalisasi/fallback.

---

## 2. Diagram Arsitektur & *Trust Boundary*

Alur komunikasi menyeluruh mengikuti pola:  
**`Frontend -> Backend -> Provider AI -> Backend -> Frontend`** (untuk pembuatan draf), lalu **terpisah** dengan alur konfirmasi pengguna ke database (**`Frontend -> Backend -> PostgreSQL`**).

![Diagram Arsitektur Fitur AI dan Trust Boundary](./images/arsitektur-ai-trust-boundary.png)

```text
+-----------------------------------+       TRUST BOUNDARY 1        +----------------------------------------------+       TRUST BOUNDARY 2       +----------------------------------+
|  FRONTEND (React + Vite)          |  (Untrusted Client <-> API)   |  BACKEND (NestJS API Server)                 |  (Server <-> External AI)    |  PROVIDER AI                     |
|  http://localhost:5173            |                               |  http://localhost:3001/api                   |                              |  Google Gemini API               |
|                                   |  1. POST /api/ai/task-draft   |                                              |  3. POST :generateContent    |  generativelanguage.googleapis   |
|  - Input teks bebas (prompt)      |  + Authorization: Bearer JWT  |  - JwtAuthGuard (401 jika tidak valid)       |  + Header: x-goog-api-key    |  Model: gemini-2.5-flash         |
|  - TIDAK ADA API KEY di frontend  | ----------------------------> |  - @Throttle (10 req/menit)                  |  + systemInstruction +       |                                  |
|                                   |                               |  - ValidationPipe + GenerateTaskDraftDto     |    <user_note> delimiter     |  - Memproses teks bebas menjadi  |
|                                   |                               |  - Membaca GEMINI_API_KEY dari backend/.env  | ---------------------------> |    kandidat JSON terstruktur     |
|                                   |                               |                                              |                              |                                  |
|                                   |  5. HTTP 200 { draft, meta }  |  4. normalizeTaskDraft(rawModelOutput)       |  4a. Raw JSON / Text Output  |  (Output dianggap UNTRUSTED &    |
|  - Membuka Modal Draf Form        | <---------------------------- |  - Parse JSON defensif & whitelist field     | <--------------------------- |   non-deterministik!)            |
|  - User memeriksa & mengedit      |                               |  - Cek pola prompt injection & strip HTML    |                              +----------------------------------+
+-----------------+-----------------+                               |  - Validasi enum/tanggal + nilai fallback    |
                  |                                                 |  - TIDAK menulis ke database!                |
                  | 6. Klik "Konfirmasi & Simpan Tugas"             +----------------------+-----------------------+
                  |    (Human-in-the-Loop Gate)                                            |
                  |                                                                        | 7. POST /api/tasks (JWT + CreateTaskDto)
                  +----------------------------------------------------------------------->|    Parameterized Query (TypeORM)
                                            TRUST BOUNDARY 3                               v
                                    (AI Draft <-> Database Persistence)            +----------------+
                                                                                   |  PostgreSQL    |
                                                                                   |  (tabel tasks) |
                                                                                   +----------------+
```

---

## 3. Penjelasan *Trust Boundary* & Penyimpanan API Key

### A. Tiga *Trust Boundary* Utama

1. ***Trust Boundary 1* — Browser (Frontend) ↔ Backend NestJS**
   - Semua data yang berasal dari browser dianggap tidak tepercaya (*untrusted*).
   - Setiap request ke `POST /api/ai/task-draft` wajib melewati:
     - `JwtAuthGuard` (memverifikasi token JWT pada header `Authorization: Bearer <token>`, menolak dengan HTTP 401 jika tidak valid).
     - `@Throttle({ default: { limit: 10, ttl: 60000 } })` untuk mencegah penyalahgunaan kuota AI (*Unbounded Consumption*).
     - `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`) bersama `GenerateTaskDraftDto` (`@IsString()`, `@IsNotEmpty()`, `@MinLength(5)`, `@MaxLength(600)`).

2. ***Trust Boundary 2* — Backend NestJS ↔ Provider AI (Google Gemini API)**
   - **Arah Keluar (*Outbound*):** Hanya backend yang memegang kredensial API. Backend membungkus teks pengguna dalam delimiter `<user_note>...</user_note>` terpisah dari `systemInstruction`, membatasi `maxOutputTokens: 512`, dan memasang `AbortSignal.timeout(15000)` agar server tidak menggantung jika provider lambat.
   - **Arah Masuk (*Inbound*):** Keluaran dari LLM **tetap dianggap tidak tepercaya** (*untrusted*) karena bersifat probabilistik dan berpotensi dipengaruhi *prompt injection*. Oleh sebab itu, semua keluaran wajib melewati fungsi `normalizeTaskDraft()` sebelum dikembalikan ke frontend.

3. ***Trust Boundary 3* — Draf AI ↔ Penyimpanan Database (*Human-in-the-Loop Gate*)**
   - Endpoint `POST /api/ai/task-draft` bersifat *stateless* dan **tidak memiliki dependensi ke `TasksRepository` maupun koneksi tulis database**.
   - Data baru benar-benar disimpan ke PostgreSQL setelah pengguna secara sadar meninjau draf pada form modal, mengubah field bila diperlukan, lalu menekan tombol **"Konfirmasi & Simpan Tugas"** yang memanggil endpoint `POST /api/tasks`.

### B. Lokasi Penyimpanan API Key

- API key Gemini disimpan **eksklusif** di file environment sisi server: `backend/.env` dengan variabel `GEMINI_API_KEY` (dan contoh template kosong di `backend/.env.example`).
- File `backend/.env` terdaftar di `.gitignore` sehingga rahasia tidak pernah masuk ke repository Git/GitHub.
- Di dalam backend, `AiService` (yang dipanggil oleh endpoint **`POST /api/ai/task-draft`**) membaca `GEMINI_API_KEY` melalui `ConfigService` dan mengirimkannya melalui HTTP header `x-goog-api-key` (bukan query string URL agar tidak tercetak di access log).
- Kode frontend (`frontend/src/**`) maupun variabel `VITE_*` **sama sekali tidak menyimpan atau mengetahui API key Gemini**.

---

## 4. Rencana Modul Implementasi

1. **Backend (`backend/src/ai/`):**
   - `dto/generate-task-draft.dto.ts` — validasi input prompt teks bebas.
   - `ai.normalizer.ts` — fungsi murni `normalizeTaskDraft()` untuk validasi ulang setiap field, sanitasi HTML/karakter kontrol, deteksi indikasi *prompt injection*, dan pemberian nilai fallback.
   - `ai.service.ts` — pemanggilan Google Gemini API (`gemini-2.5-flash`) dengan `systemInstruction`, `responseSchema`, timeout, dan penanganan error yang aman (*graceful degradation*, tidak crash).
   - `ai.controller.ts` — endpoint `POST /api/ai/task-draft` diproteksi `JwtAuthGuard` dan `@Throttle`.
   - `ai.module.ts` — registrasi modul ke `AppModule`.
2. **Frontend (`frontend/src/`):**
   - `api/client.ts` & `types/index.ts` — fungsi `aiApi.generateTaskDraft(prompt)` + tipe response draf AI.
   - `components/AiDraftPanel.tsx` — panel **AI Forge Assistant — Draf Tugas Gemini** pada Dashboard tema Dark *The Forge* dengan tombol contoh cepat (termasuk uji *prompt injection*) dan penanganan error AI yang jelas tanpa crash.
   - `components/TaskModal.tsx` & `components/Dashboard.tsx` — mode draf *Human-in-the-Loop* lengkap dengan banner peninjauan, informasi normalisasi/fallback, dan tombol konfirmasi eksplisit **"Konfirmasi & Simpan Tugas"**.
