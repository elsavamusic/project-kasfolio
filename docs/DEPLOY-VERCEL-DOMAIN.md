# Rancangan Deploy Gratis (Neon + Vercel) & Strategi Domain Kasfolio

> **Tanggal:** 7 Desember 2026
> **Tujuan:** Menjalankan Kasfolio secara **gratis (Rp 0/bulan)** untuk pemakaian harian pribadi & usaha menggunakan subdomain **`kasfolio.elsava.web.id`** terlebih dahulu, sambil menyiapkan jalur migrasi mulus (*zero-downtime*) saat pindah ke **domain baru mandiri** nanti.

---

## Ringkasan Arsitektur Gratis (Tahap 1)

| Komponen | Layanan & Paket | Region | Kuota Gratis (Aman untuk Harian) |
|---|---|---|---|
| **Web & API** | **Vercel Hobby** (Gratis) | `sin1` (Singapore) | 100 GB bandwidth/bln, auto-deploy dari GitHub, HTTPS otomatis, 2 daily cron |
| **Database** | **Neon Free** (Project khusus `kasfolio`) | AWS `ap-southeast-1` (Singapore) | 0.5 GB storage (~500.000+ transaksi), 100 CU-jam/bln, auto-suspend saat idle |
| **Email Auth** | **Resend Free** | Global | 3.000 email/bln (100/hari) — sangat cukup untuk verifikasi & reset password |
| **Domain Awal** | **`kasfolio.elsava.web.id`** | DNS `elsava.web.id` | Rp 0 (memakai domain aktif yang sudah dimiliki) |

> **Kenapa Singapore (`sin1` + `ap-southeast-1`)?**
> `vercel.json` sudah mengunci region fungsi ke **`sin1`** (Singapore). Jika project Neon juga dibuat di **AWS Asia Pacific (Singapore)**, jarak server aplikasi ↔ database hanya ~1–3 ms, dan dari Indonesia latensi total sangat cepat (~30–60 ms).

---

## Tahap 1 — Go-Live Gratis di `kasfolio.elsava.web.id`

### 1. Push Repo ke GitHub (Private)

Git lokal sudah diinisialisasi dengan branch `main` dan `develop`. Untuk mengunggah ke GitHub:

1. Login GitHub CLI sekali saja:
   ```powershell
   gh auth login
   ```
2. Buat repo private `kasfolio` dan push:
   ```powershell
   gh repo create kasfolio --private --source=. --remote=origin --push
   git push -u origin develop
   ```
   *(Atau lewat **GitHub Desktop**: File → Add local repository → Publish repository → centang "Keep this code private".)*

### 2. Buat Project Neon Khusus `kasfolio` (Gratis)

> **Wajib project Neon terpisah** dari project elsava, agar data keuangan terisolasi penuh (kalau satu project bermasalah atau di-reset, data keuangan tetap aman). Akun Neon boleh sama.

1. Masuk ke https://console.neon.tech → **New Project**:
   - **Project name:** `kasfolio`
   - **Region:** **AWS Asia Pacific (Singapore / `ap-southeast-1`)**
   - **Postgres version:** default (16/17)
2. Klik **Connect** dan catat **dua** connection string:
   - **Pooled connection** (host mengandung `-pooler`, contoh `ep-xxxx-pooler.ap-southeast-1.aws.neon.tech`) → dipakai sebagai **`DATABASE_URL`** di Vercel & `.env.local`.
   - **Direct connection** (tanpa `-pooler`) → dipakai sebagai **`DATABASE_URL_UNPOOLED`** khusus untuk menjalankan migrasi tabel.
3. Buat tabel di Neon sekali dari laptop:
   - Salin `.env.example` menjadi `.env.local`, isi `DATABASE_URL` dan `DATABASE_URL_UNPOOLED`.
   - Jalankan:
     ```powershell
     npm run db:migrate
     ```
   - Pastikan muncul: `Selesai: struktur database sudah terbaru.`

### 3. Generate Secret Rahasia

Jalankan di PowerShell untuk membuat 2 kunci acak (jangan pernah commit ke Git):

```powershell
# Untuk BETTER_AUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# Untuk CRON_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Setup Email Verifikasi (Resend + `elsava.web.id`)

Untuk mengirim email verifikasi akun & reset password tanpa mengganggu email utama `elsava.web.id`, gunakan subdomain khusus email **`mail.kasfolio.elsava.web.id`** (atau **`mail.elsava.web.id`** jika belum dipakai):

1. Masuk ke https://resend.com → **Domains → Add Domain** → isi `mail.kasfolio.elsava.web.id` (region: `ap-northeast-1` / Tokyo terdekat).
2. Salin record DNS yang diminta Resend (**MX**, **TXT SPF**, **TXT DKIM**) ke panel DNS `elsava.web.id`.
   - Record DNS ini hanya untuk subdomain `mail.kasfolio`, jadi **tidak menyentuh** record MX/website utama `elsava.web.id`.
3. Tambahkan record DMARC opsional:
   - Type: `TXT`, Name: `_dmarc.mail.kasfolio`, Value: `v=DMARC1; p=none;`
4. Tunggu status **Verified** di Resend → buat **API Key** (izin *Sending access*).
5. Gunakan `EMAIL_FROM`:
   ```text
   Kasfolio <noreply@mail.kasfolio.elsava.web.id>
   ```

> **Tip cepat jika ingin langsung tes sebelum DNS Resend selesai:**
> Jika `RESEND_API_KEY` dan `EMAIL_FROM` sementara dikosongkan, aplikasi **tidak error** — link verifikasi dicetak di **Vercel Dashboard → Logs**, sehingga kamu tetap bisa verifikasi akun pertamamu dari sana, lalu pasang Resend kapan pun siap.

### 5. Deploy ke Vercel (Gratis)

1. Buka https://vercel.com/new → impor repo private **`kasfolio`** dari GitHub.
2. **Framework Preset:** Next.js (terdeteksi otomatis). **Root Directory:** `.`
3. Isi **Environment Variables**:

| Variable | Environment | Nilai |
|---|---|---|
| `DATABASE_URL` | Production, Preview | Connection string Neon **POOLED** (`-pooler`) |
| `DATABASE_URL_UNPOOLED` | Production, Preview | Connection string Neon **DIRECT** (tanpa `-pooler`) |
| `BETTER_AUTH_SECRET` | Production, Preview | String acak base64 dari langkah 3 |
| `BETTER_AUTH_URL` | **Production saja** | `https://kasfolio.elsava.web.id` *(KOSONGKAN di Preview agar URL preview otomatis jalan)* |
| `ALLOWED_SIGNUP_EMAILS` | Production | Email pribadimu (contoh: `hiwebee@gmail.com`) — **melindungi Neon gratis dari pendaftar tak dikenal** |
| `RESEND_API_KEY` | Production | API key Resend (`re_...`) |
| `EMAIL_FROM` | Production | `Kasfolio <noreply@mail.kasfolio.elsava.web.id>` |
| `CRON_SECRET` | Production | String acak hex dari langkah 3 |

4. Klik **Deploy**.

### 6. Hubungkan Subdomain `kasfolio.elsava.web.id`

1. Di Vercel Project → **Settings → Domains** → klik **Add Domain** → masukkan `kasfolio.elsava.web.id`.
2. Vercel akan menampilkan record DNS yang perlu ditambahkan di panel DNS `elsava.web.id` (biasanya satu record **CNAME** untuk host `kasfolio` menuju target `*.vercel-dns-*.com` yang ditampilkan Vercel).
   - **Jangan ubah** record A / CNAME / MX milik `elsava.web.id` utama! Cukup tambah 1 record `CNAME` untuk subdomain `kasfolio`.
3. Tunggu 1–10 menit hingga Vercel memverifikasi DNS dan menerbitkan sertifikat SSL/HTTPS otomatis.

### 7. Verifikasi Pasca-Deploy (Checklist Wajib)

1. Buka `https://kasfolio.elsava.web.id/api/health` → harus mengembalikan:
   ```json
   { "ok": true, "db": "ok", "timestamp": "..." }
   ```
2. Buka `https://kasfolio.elsava.web.id/daftar`:
   - Coba daftar dengan email lain → harus ditolak (*"Pendaftaran saat ini khusus undangan."*).
   - Daftar dengan email pribadimu (`ALLOWED_SIGNUP_EMAILS`) → verifikasi → login → buat wallet → catat transaksi test.
3. Pasang ke layar utama HP (*Add to Home Screen* di Chrome Android / Safari iOS) — ikon & mode standalone PWA langsung aktif.
4. Rekonsiliasi otomatis berjalan setiap hari pukul **03:00 WIB** (`0 20 * * *` UTC) via `/api/cron/reconcile`.

---

## Tahap 2 — Rancangan Domain Baru Mandiri (Saat Siap Upgrade Merek)

Saat Kasfolio siap berdiri dengan domain sendiri (untuk branding mandiri, dipakai tim/keluarga, atau rencana publikasi), berikut rancangan lengkapnya.

### 1. Rekomendasi Nama Domain & Estimasi Biaya

Hasil cek ketersediaan langsung melalui Vercel Registrar API pada **7 Desember 2026** *(ketersediaan & harga dapat berubah sewaktu-waktu sebelum pembelian)*:

| Domain | Status (7 Des 2026) | Harga Tahun 1 | Perpanjangan / thn | Cocok Untuk |
|---|---|---|---|---|
| **`kasfolio.com`** *(Rekomendasi #1)* | **Tersedia** | ~$11.90 (~Rp190rb) | ~$11.90 (~Rp190rb) | Paling profesional, dipercaya global, harga perpanjangan stabil |
| **`kasfolio.app`** | **Tersedia** | ~$14.99 (~Rp240rb) | ~$15.00 (~Rp240rb) | Modern, khas aplikasi web/PWA, HSTS preload bawaan (wajib HTTPS) |
| **`kasfolio.dev`** | **Tersedia** | ~$13.00 (~Rp210rb) | ~$13.00 (~Rp210rb) | Alternatif teknis/developer |
| **`kasfolio.id`** / **`kasfolio.my.id`** | Cek registrar PANDI | ~Rp220rb (`.id`) / ~Rp25rb (`.my.id`) | Sama | Identitas kuat Indonesia (`.my.id` paling hemat untuk pribadi) |

**Rekomendasi pilihan:**
- Jika ingin **merek serius jangka panjang**: **`kasfolio.com`** (perpanjangan murah, tidak premium, mudah diingat semua orang).
- Jika ingin **paling hemat biaya tahunan**: **`kasfolio.my.id`** (sekitar Rp25.000–35.000/tahun di registrar PANDI seperti Rumahweb / Niagahoster / BiznetGio).

**Rekomendasi Registrar (untuk `.com` / `.app`):**
- **Cloudflare Registrar** (harga modal tanpa markup, DNS paling cepat & gratis, mudah kelola DNS & email routing), atau
- **Vercel Domains** (langsung terintegrasi ke project Vercel tanpa perlu atur DNS manual).
- Untuk `.id` / `.my.id`: **Rumahweb**, **Niagahoster**, atau **IDCloudHost** (bisa diarahkan nameserver-nya ke **Cloudflare DNS gratis** agar manajemen DNS cepat & rapi).

### 2. Arsitektur DNS Domain Baru (Contoh: `kasfolio.com`)

| Record | Name / Host | Target / Value | Fungsi |
|---|---|---|---|
| **Apex** | `@` | Nilai A / ALIAS resmi dari **Vercel Domains** | Website utama `https://kasfolio.com` |
| **WWW** | `www` | CNAME resmi dari **Vercel Domains** (redirect 301 ke apex) | Redirect `www.kasfolio.com` → `kasfolio.com` |
| **Email MX** | `mail` | Nilai MX dari **Resend** | Jalur kirim email transaksional |
| **Email SPF** | `mail` | `TXT` dari **Resend** (`v=spf1 include:...`) | Otorisasi server pengirim email |
| **Email DKIM** | `resend._domainkey.mail` | `TXT` dari **Resend** | Tanda tangan kriptografi anti-spam |
| **Email DMARC** | `_dmarc.mail` | `v=DMARC1; p=quarantine;` | Kebijakan keamanan email agar tidak masuk spam |

> **Catatan keamanan:** Jangan pernah hardcode IP atau CNAME generik — selalu salin nilai persis yang muncul di dashboard **Vercel → Project → Settings → Domains** dan **Resend → Domains**.

### 3. Prosedur Migrasi Zero-Downtime (`kasfolio.elsava.web.id` → Domain Baru)

Karena seluruh data tersimpan di **Neon** dan konfigurasi domain di kode sudah dinamis, migrasi domain **tidak perlu memindahkan database** dan bisa dilakukan dalam ~15 menit tanpa kehilangan data:

1. **Verifikasi domain baru di Resend** (`mail.kasfolio.com`) terlebih dahulu sampai status **Verified**.
2. **Tambahkan domain baru di Vercel** (`kasfolio.com` + `www.kasfolio.com`) sementara `kasfolio.elsava.web.id` masih tetap aktif.
3. **Masa transisi (kedua domain aktif bersamaan):**
   - Di Vercel Environment Variables (Production), set:
     ```text
     BETTER_AUTH_URL=https://kasfolio.com
     BETTER_AUTH_TRUSTED_ORIGINS=https://kasfolio.elsava.web.id,https://kasfolio.com
     EMAIL_FROM=Kasfolio <noreply@mail.kasfolio.com>
     ```
   - Redeploy Production.
4. **Uji menyeluruh di domain baru:**
   - Cek `https://kasfolio.com/api/health`
   - Login, cek saldo & seluruh data lama (langsung muncul karena Neon tetap sama)
   - Uji kirim email reset password / verifikasi dari `noreply@mail.kasfolio.com`
5. **Aktifkan redirect 301 (opsional, direkomendasikan):**
   - Di Vercel → Domains → ubah `kasfolio.elsava.web.id` menjadi **Redirect (301 Permanent)** ke `https://kasfolio.com`.
   - Dengan begitu, bookmark lama atau shortcut HP lama otomatis diarahkan ke domain baru.
6. **Bersihkan:** Setelah 1–2 minggu stabil, hapus `kasfolio.elsava.web.id` dari `BETTER_AUTH_TRUSTED_ORIGINS`, lalu pasang ulang PWA dari `https://kasfolio.com`.

---

## Ringkasan Batas Gratis & Tips Hemat Kuota

- **Neon Free (0.5 GB & 100 CU-jam/bln):**
  - Aplikasi sudah menggunakan `pg.Pool` dengan `idleTimeoutMillis: 20s` + `attachDatabasePool` (`@vercel/functions`), sehingga koneksi langsung dilepas saat tidak dipakai dan Neon cepat masuk mode sleep (hemat CU-jam).
  - Untuk pemakaian pribadi + 1–3 usaha UMKM, 0.5 GB muat ratusan ribu transaksi (puluhan tahun pemakaian).
- **Backup berkala:** Gunakan tombol **Pengaturan → Unduh backup CSV** secara berkala (misalnya sebulan sekali) agar selalu punya salinan offline di laptop/Google Drive.
- **Keamanan data keuangan:** Jangan pernah matikan `ALLOWED_SIGNUP_EMAILS` selama memakai paket gratis pribadi, kecuali memang sudah siap membuka pendaftaran untuk orang lain.
