# Kasfolio

Aplikasi web **mobile-first** untuk mencatat keuangan **pribadi** dan **usaha (UMKM)** dalam satu akun, dengan pembukuan yang tetap terpisah.

- **Workspace** = buku keuangan (Pribadi, plus satu atau lebih Usaha)
- **Wallet** = tempat uang berada, bebas nama (BCA, Cash, GoPay, Celengan, ...)
- **Ledger** = saldo selalu dihitung dari transaksi, tidak diketik manual

## Status

| Fase | Isi | Status |
|---|---|---|
| 1 | MVP: login, wallet, transaksi, transfer, kategori, dashboard, impor CSV, sampah, PWA | **Build pertama selesai**, 122 test otomatis + 28 skenario browser lulus. Lihat [hasil test](docs/HASIL-TEST.md) |
| 2 | Usaha + tim | **Bagian A selesai** (usaha, laba rugi, modal/prive/pinjaman pemilik, refund, hutang piutang, log aktivitas), 183 test otomatis + 20 skenario browser lulus. **Undang tim + role belum.** Lihat [hasil test](docs/HASIL-TEST.md) |
| 3 | Laporan + perencanaan | Belum mulai |
| 4 | AI + otomasi | Belum mulai |

## Dokumen

- [Blueprint aplikasi](docs/Kasfolio-Blueprint.md): PRD, alur, desain database, aturan bisnis, acceptance criteria
- [Test case positif dan negatif](docs/TEST-CASES.md): ditulis sebelum coding, jadi pegangan "benar atau tidak"
- [Test case fase 2](docs/TEST-CASES-FASE2.md): usaha, transfer pribadi ↔ usaha, refund, laba rugi, hutang piutang, log
- [Hasil test](docs/HASIL-TEST.md): apa yang sudah dites, hasilnya, dan apa yang belum
- [Setup Neon, domain, dan email](docs/SETUP-NEON-EMAIL.md): langkah yang perlu kamu lakukan sebelum online
- [Rancangan Deploy Gratis & Domain](docs/DEPLOY-VERCEL-DOMAIN.md): panduan deploy Neon + Vercel gratis di `kasfolio.elsava.web.id` dan rancangan migrasi ke domain baru (`kasfolio.com` / `.id`)
- [Rancangan Integrasi Email & Pengingat Bulanan](docs/EMAIL-AUTOMATION-PLAN.md): registrasi email, pengingat jatuh tempo, dan rekap bulanan otomatis + lampiran CSV
- [Rancangan Multi-User & Goals Bersama](docs/MULTI-USER-GOALS-PLAN.md): undang partner/tim, target tabungan bersama, dan laporan gabungan lintas project
- [Rancangan GitHub](docs/GITHUB-PLAN.md): branch, commit, PR, aturan keamanan

## Tech stack

| Bagian | Pilihan | Catatan |
|---|---|---|
| Aplikasi | Next.js 16 + TypeScript + Tailwind CSS | Satu project untuk tampilan dan server |
| Database | **PostgreSQL di Neon** (project khusus Kasfolio) | Development boleh tanpa Neon: otomatis memakai PGlite (Postgres lokal) |
| Akses database | Drizzle ORM | Struktur tabel di `src/db/schema.ts`, migrasi di `drizzle/` |
| Login | **Better Auth** | Pengganti Supabase Auth di blueprint, karena database kita Neon |
| Email | **Resend** (noreply@domain-baru) | Development: email cukup tampil di terminal |
| Test | Vitest | `npm test` |

## Menjalankan di laptop (Windows)

Sekali saja:

1. Pasang **Node.js versi 20.12 atau lebih baru** dari https://nodejs.org (pilih LTS).
2. Buka folder ini di VS Code, lalu buka Terminal (menu **Terminal → New Terminal**).
3. Pasang library:
   ```
   npm install
   ```
4. Salin file contoh pengaturan:
   ```
   copy .env.example .env.local
   ```
   Untuk mencoba di laptop, **isi tidak perlu diubah**. Tanpa `DATABASE_URL`, aplikasi memakai database lokal di folder `.data/`.

Setiap kali mau menjalankan:

```
npm run dev
```

Buka http://localhost:3000 di browser. Daftar akun, lalu **lihat terminal**: email verifikasi muncul di sana lengkap dengan link-nya. Klik/salin link itu ke browser untuk mengaktifkan akun.

Perintah lain:

| Perintah | Gunanya |
|---|---|
| `npm test` | Menjalankan semua test otomatis (tidak perlu Neon) |
| `npm run typecheck` | Cek kesalahan penulisan kode TypeScript |
| `npm run lint` | Cek gaya dan potensi bug kode |
| `npm run db:migrate` | Membuat/memperbarui tabel di Neon (setelah `DATABASE_URL` diisi) |
| `npm run reconcile` | Cek kesehatan data: saldo, transfer, kategori |
| `npm run build` | Uji build versi production |

## Struktur folder

```
docs/            dokumen rancangan, test case, hasil test
drizzle/         file SQL migrasi database (dibuat otomatis dari schema)
public/          ikon aplikasi (PWA)
scripts/         migrasi dan rekonsiliasi
src/app/         halaman (dashboard, transaksi, wallet, kategori, impor, ...)
src/components/  komponen tampilan
src/db/          struktur tabel + koneksi database
src/lib/         fungsi bantu: format rupiah, tanggal/zona waktu, pembaca CSV
src/server/      logika bisnis: saldo, transfer, refund, impor, usaha/laba rugi, hutang piutang, login, email, isolasi data
tests/           test otomatis (Vitest)
```

## Prinsip penting di kode

- Uang disimpan sebagai **bilangan bulat rupiah** (`bigint`), tidak pernah float.
- **Saldo = Σ(nominal × arah)** transaksi aktif. Saldo awal pun dicatat sebagai baris ledger.
- **Transfer = 1 baris transfer + 2 kaki** (keluar dan masuk), disimpan dalam satu transaksi database. Biaya admin dicatat terpisah. Transfer tidak pernah dihitung sebagai pemasukan/pengeluaran.
- **Isolasi data**: semua akses data lewat `src/server/access.ts`, yang mengecek kepemilikan. Data milik orang lain selalu dijawab "tidak ditemukan".
- **Refund** selalu terhubung ke transaksi asli dan mengurangi kategori aslinya (bukan dicatat sebagai pemasukan/biaya baru).
- **Hutang usaha ke pemilik** dan **sisa hutang/piutang** tidak disimpan sebagai angka, tapi dihitung dari transfer dan pembayaran yang masih aktif, sama seperti saldo.
- Hapus = **soft delete** (masuk Sampah 30 hari), dan setiap perubahan dicatat di **audit log**.

## Keamanan

Jangan pernah commit file `.env` / `.env.local`, kunci API, atau data keuangan asli. File `.gitignore` sudah mengecualikan semuanya. Lihat [bagian 11 Rancangan GitHub](docs/GITHUB-PLAN.md#11-aturan-keamanan-jangan-pernah-commit-rahasia).
