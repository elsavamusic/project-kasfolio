# Rancangan Integrasi Email, Pengingat Bulanan & Rekap Ekspor Otomatis

> **Tanggal:** 7 Desember 2026
> **Tujuan:** Memanfaatkan satu jalur email transaksional (**Resend**, gratis 3.000 email/bulan) untuk seluruh siklus akun dan otomasi laporan keuangan Kasfolio — mulai dari registrasi user hingga pengingat bulanan, lampiran ekspor CSV, dan pengingat jatuh tempo hutang/piutang.

---

## 1. Arsitektur Jalur Email (Sudah Siap di Kode)

```mermaid
flowchart LR
    U["User (HP / Web)"] -->|"Daftar / Reset"| BA["Better Auth (src/server/auth-config.ts)"]
    C["Vercel Cron / Schedules"] -->|"Bulanan & Harian"| API["/api/cron/*"]
    U -->|"Klik Kirim Rekap"| ACT["Server Action / API"]
    BA --> EM["src/server/email.ts"]
    API --> EM
    ACT --> EM
    EM -->|"HTTPS API"| RS["Resend (noreply@mail.kasfolio.elsava.web.id)"]
    RS -->|"SPF + DKIM + DMARC"| INB["Inbox User (Gmail / dll)"]
```

- **Saat ini (Fase Aktif):**
  - Tombol **Daftar Akun dengan Email** di landing page (`/login` & `/daftar`) langsung terintegrasi ke Better Auth → `sendEmail()` di `src/server/email.ts`.
  - Otomatis mengirim email:
    1. **Verifikasi Akun** (link berlaku 1 jam, auto-login setelah klik, tersedia tombol **Kirim Ulang Email Verifikasi**).
    2. **Reset Password** (link sekali pakai 1 jam).
    3. **Peringatan Email Sudah Terdaftar** (tanpa membocorkan status akun ke pihak lain).
  - Pengiriman memakai **Resend** (`RESEND_API_KEY` + `EMAIL_FROM`). Saat pengembangan lokal (tanpa API key), isi email & link muncul otomatis di terminal.

---

## 2. Roadmap Pengembangan Email Otomatis (Fase 3)

### A. Pengingat & Rekap Bulanan Otomatis + Lampiran CSV

Setiap **tanggal 1 pukul 08:00 WIB** (atau tanggal pilihan user), sistem otomatis mengirimkan email **Ringkasan Keuangan Bulan Lalu** berisi:

1. **Ringkasan Eksekutif (Pribadi & Tiap Usaha):**
   - Total Saldo akhir bulan per workspace & daftar saldo wallet
   - Total Pemasukan, Pengeluaran, Arus Kas Bersih, dan Rasio Simpan (%)
   - Top 5 Kategori Pengeluaran terbesar
   - Ringkasan **Laba Rugi Usaha** (Omzet, HPP, Laba Kotor, Biaya Operasional, Laba Bersih, Margin)
   - Daftar Piutang & Hutang yang masih berjalan
2. **Lampiran Otomatis (Attachment):**
   - File `kasfolio-rekap-YYYY-MM.csv` (hasil `toCsv()` yang sama dengan fitur **Backup CSV**, aman dari formula injection, UTF-8 BOM untuk Excel) dilampirkan langsung melalui field `attachments` pada Resend API.
3. **Tombol CTA Langsung ke Aplikasi:**
   - *"Buka Laporan Lengkap di Kasfolio →"* menuju `https://kasfolio.elsava.web.id/?bulan=YYYY-MM`.

### B. Pengingat Hutang & Piutang Jatuh Tempo

Setiap pagi pukul **07:30 WIB** (bisa digabung dalam 1 job harian agar tetap muat di paket gratis **Vercel Hobby** yang membatasi 2 daily cron):
- Cek tabel `debts` dengan `due_on` = **H-3**, **H-0 (hari ini)**, atau **lewat jatuh tempo** yang belum lunas.
- Kirim 1 email ringkasan (*digest*) per user (bukan spam per item) berisi nama kontak, sisa nominal, dan tautan langsung ke `/hutang/[id]`.

### C. Kirim Rekap & Ekspor On-Demand ke Email

- Tambahan tombol **"Kirim Rekap Bulan Ini ke Email"** di halaman **Beranda**, **Usaha (Laba Rugi)**, dan **Pengaturan**.
- Berguna saat ingin langsung mengirim laporan bulanan ke email pribadi, pasangan, atau pembukuan pajak tanpa harus unduh manual di HP.

---

## 3. Rancangan Perubahan Database (`drizzle/0002_email_automation.sql`)

Cukup menambah **2 tabel kecil** di Neon:

| Tabel | Kolom Utama | Fungsi |
|---|---|---|
| **`notification_preferences`** | `user_id` (PK), `monthly_recap_enabled` (bool, default `true`), `recap_day` (int, default `1`), `attach_csv` (bool, default `true`), `debt_reminder_enabled` (bool, default `true`), `debt_remind_days_before` (int, default `3`), `weekly_digest_enabled` (bool, default `false`), `updated_at` | Menyimpan pengaturan notifikasi tiap user (diatur dari halaman **Pengaturan → Notifikasi Email**). |
| **`email_delivery_logs`** | `id`, `user_id`, `kind` (`monthly_recap` \| `debt_reminder` \| `manual_export`), `period_key` (mis. `2026-12`), `status` (`sent` \| `failed`), `provider_id`, `error_message`, `sent_at` | **Anti-kirim ganda** (idempotent: unique index pada `user_id + kind + period_key`) sekaligus riwayat pengiriman email. |

---

## 4. Strategi Cron Gratis (Muat di Vercel Hobby Rp 0/bln)

Vercel Hobby mengizinkan **2 daily cron job** gratis. Strategi penjadwalan Kasfolio agar **100% tetap gratis**:

| Cron Job | Jadwal (UTC → WIB) | Endpoint | Tugas |
|---|---|---|---|
| **Job 1 — Rekonsiliasi** *(Sudah aktif)* | `0 20 * * *` (03:00 WIB) | `/api/cron/reconcile` | Cek integritas saldo, transfer, refund, & hutang/piutang. |
| **Job 2 — Email Dispatcher Harian** *(Fase 3)* | `0 1 * * *` (08:00 WIB) | `/api/cron/notifications` | Cek apakah hari ini tanggal `recap_day` user → kirim **Rekap Bulanan + CSV**; sekaligus cek hutang/piutang H-3 / H-0 → kirim **Pengingat Jatuh Tempo**. |

Dengan menggabungkan rekap bulanan dan pengingat hutang ke **1 endpoint dispatcher harian**, seluruh fitur otomatisasi email tetap berjalan di **Vercel Hobby Free + Neon Free + Resend Free (Rp 0/bulan)**!

---

## 5. Keamanan & Privasi Email

1. **Verifikasi wajib sebelum menerima rekap:** hanya user dengan `email_verified = true` yang dikirimi email otomatis.
2. **Unsubscribe 1-klik:** setiap email otomatis menyertakan link berhenti berlangganan bertanda tangan HMAC (*signed token*) menuju `/api/notifications/unsubscribe` tanpa perlu login.
3. **Opsi sembunyikan lampiran sensitif:** user bisa mematikan `attach_csv` di Pengaturan bila tidak ingin mutasi CSV tersimpan di inbox email (cukup ringkasan angka saja).
4. **Otentikasi Cron:** semua endpoint `/api/cron/*` wajib `Authorization: Bearer $CRON_SECRET` dengan perbandingan `timingSafeEqual`.
