# Setup Neon, Domain, dan Email Noreply

> Untuk mencoba di laptop, **semua ini belum perlu**. Aplikasi jalan dengan database lokal dan email tampil di terminal.
> Langkah di bawah dibutuhkan saat Kasfolio mau dipakai sungguhan / online.
> Untuk panduan deploy lengkap gratis (Neon + Vercel di **`kasfolio.elsava.web.id`**) dan rancangan migrasi ke **domain baru mandiri** nanti, lihat **[DEPLOY-VERCEL-DOMAIN.md](./DEPLOY-VERCEL-DOMAIN.md)**.

## Keputusan arsitektur (3 Desember 2026)

| Pertanyaan | Keputusan | Alasan |
|---|---|---|
| Pakai database Neon elsavapick atau baru? | **Project Neon baru, khusus Kasfolio** | Data keuangan terisolasi. Kalau satu aplikasi bermasalah (error, kuota habis, salah hapus), aplikasi lain aman. Akun Neon boleh sama, paket gratis Neon membolehkan banyak project. |
| Domain? | **Domain baru**, misalnya kasfolio.com atau kasfolio.id | Merek sendiri, dan reputasi email terpisah dari elsavapick. |
| Perlu email noreply? | **Ya**, untuk verifikasi akun dan reset password | Tanpa verifikasi, orang bisa mendaftar memakai email orang lain. |
| Layanan email | **Resend** | Ada paket gratis, cukup untuk awal, cara pakainya sederhana (cukup API key). Brevo juga bisa jika nanti mau pindah: cukup ubah `src/server/email.ts`. |
| Login | **Better Auth** (bukan Supabase Auth seperti di blueprint) | Supabase Auth hanya jalan dengan database Supabase. Better Auth gratis, kodenya di aplikasi sendiri, datanya di Neon. Fitur sama: daftar, verifikasi email, reset password, kunci setelah 5x salah. |

## Langkah 1 — Buat project Neon (±5 menit)

1. Buka https://console.neon.tech dan masuk.
2. Klik **New Project**.
   - Name: `kasfolio`
   - Region: **AWS Asia Pacific (Singapore)**, paling dekat dengan Indonesia
   - Postgres version: biarkan default
3. Setelah jadi, klik **Connect**, pilih **Connection string**, salin teks yang diawali `postgresql://...`.
4. **Jangan kirim connection string ke chat, email, atau GitHub.** Tempel hanya ke file `.env.local` di laptop:
   ```
   DATABASE_URL=postgresql://....neon.tech/neondb?sslmode=require
   ```
5. Di terminal VS Code, jalankan:
   ```
   npm run db:migrate
   ```
   Kalau muncul `Selesai: struktur database sudah terbaru.`, tabel sudah dibuat di Neon.
6. Jalankan `npm run dev` lagi. Sekarang data tersimpan di Neon, bukan di laptop.

## Langkah 2 — Beli domain

Beli di registrar mana pun (Niagahoster, Rumahweb, Cloudflare, Namecheap, dll). Setelah dibeli, pastikan kamu bisa membuka menu **DNS** domain itu.

## Langkah 3 — Email noreply lewat Resend

1. Daftar di https://resend.com.
2. Menu **Domains → Add Domain**, isi domain baru kamu (saran: pakai subdomain `mail.domainmu.com` supaya rapi).
3. Resend menampilkan beberapa **record DNS** (biasanya: 1 TXT untuk SPF, 1 TXT untuk DKIM, 1 MX). Salin persis ke menu DNS di registrar domain.
   - **SPF** = daftar server yang boleh mengirim email atas nama domainmu.
   - **DKIM** = tanda tangan digital supaya email tidak dianggap palsu.
   - Tambahkan juga **DMARC** (TXT dengan nama `_dmarc`, isi `v=DMARC1; p=none;`) supaya Gmail lebih percaya.
4. Tunggu sampai status domain di Resend **Verified** (bisa beberapa menit sampai beberapa jam).
5. Menu **API Keys → Create API Key**, izin "Sending access". Salin key-nya (hanya muncul sekali).
6. Isi di `.env.local` (dan nanti di pengaturan Environment Variables Vercel):
   ```
   RESEND_API_KEY=re_xxxxxxxx
   EMAIL_FROM=Kasfolio <noreply@mail.domainmu.com>
   BETTER_AUTH_URL=https://domainmu.com
   BETTER_AUTH_SECRET=(string acak panjang, lihat .env.example)
   ```

Setelah `RESEND_API_KEY` dan `EMAIL_FROM` diisi, email sungguhan terkirim. Kalau kosong, email hanya tampil di terminal.

## Langkah 4 — Online (nanti)

Deploy ke Vercel dilakukan setelah repo GitHub disetujui (lihat docs/GITHUB-PLAN.md). Di Vercel, isi 5 variabel di atas di **Settings → Environment Variables**. Jangan pernah menaruh nilai aslinya di kode.
