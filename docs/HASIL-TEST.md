# Hasil Test Kasfolio

> Pengerasan produksi Neon + Vercel: 7 Desember 2026 (bagian atas). Fase 2 bagian A: 6 Desember 2026. Fase 1: 3 Desember 2026.

## Mutasi SeaBank dan deteksi bank (23 Desember 2026)

| Uji | Hasil |
|---|---|
| Test otomatis (`npm test`) | **225 lulus, 0 gagal** (21 baru di `tests/seabank.test.ts`) |
| PDF Rekening Koran SeaBank asli, 5 halaman | 44/44 transaksi, total masuk, keluar, dan saldo akhir cocok (selisih Rp0) |
| Upload PDF yang sama dua kali | 44/44 terdeteksi duplikat, termasuk baris yang judulnya sudah dikoreksi |
| Screenshot Bukti Transaksi SeaBank asli | Nominal, tanggal, jam, arah masuk, pengirim, dan referensi terbaca; scan ulang ditolak |
| PDF berformat BCA (data karangan) di browser | Dikenali sebagai BCA, total cocok |
| PDF tak dikenal, gambar buram, gambar di menu impor | Pesan jelas, tidak ada yang tersimpan |

Belum diuji: PDF BCA asli dari myBCA dan KlikBCA (filenya belum ada), CSV/Excel dari SeaBank, bukti SeaBank untuk uang keluar dan biaya admin (belum ada contoh asli).

## Pengerasan Produksi, UI/UX Modern, Impor BCA PDF & Audit Menyeluruh (7 Desember 2026)

| Jenis test | Jumlah | Hasil |
|---|---|---|
| Test otomatis (`npm test`) di PGlite (185 inti + 6 BCA PDF + 5 Scan Struk + 1 format nominal + 1 E2E Acceptance 14-skenario) | 198 | **198 lulus, 0 gagal** |
| Simulasi e-Statement BCA 8 halaman asli (positif + upload ulang + undo + non-BCA) | 85 transaksi | **100% cocok (selisih Rp0, 85/85 duplikat terdeteksi)** |
| Type check (`npm run typecheck`) | — | Bersih, 0 error |
| Lint (`npm run lint`) | — | Bersih, 0 error, 0 warning |
| Build production (`npm run build`, Next.js 16.5.0 Turbopack + `proxy.ts`) | 25 route | Berhasil |
| Audit UI Browser Desktop (`1280×800`) & Mobile (`393×852`) | Semua menu | 0 console error, 0 horizontal overflow |

### Yang disempurnakan untuk pemakaian harian individu, pasangan & UMKM

- **Database Neon + Fluid Compute (`src/db/client.ts`, `scripts/migrate.ts`, `drizzle.config.ts`)**: dukungan `DATABASE_URL_POOLED` / `DATABASE_URL_UNPOOLED`, `attachDatabasePool` (`@vercel/functions`), timeout pool aman, dan penanganan error idle disconnect saat Neon Free sleep.
- **Auth Email + Akses Cepat Username Tanpa Email (`src/server/auth-config.ts`, `src/app/api/auth/quick-access/route.ts`, `src/proxy.ts`, `next.config.ts`)**: login & daftar cepat via Username (terkunci opsional lewat `ALLOW_QUICK_LOGIN` & `ALLOWED_QUICK_USERNAMES`), `ALLOWED_SIGNUP_EMAILS`, `BETTER_AUTH_TRUSTED_ORIGINS`, Next.js 16 `proxy.ts`, dan security headers HTTP.
- **UI/UX Modern Web & Android/iPhone**: tema pure-white fintech ala Pintu (`Plus Jakarta Sans`), tombol 3D taktil, komponen **`ModernSelect`** & **`ModernDatePicker`** minimalis (format `07 Des 2026`, modal tengah di HP, pintasan Hari Ini/Kemarin), **`PeriodPicker`** (grid bulan/tahun + lompat bulan ada data), **Wallet Revamp** (Hero `TOTAL SALDO SELURUH WALLET` + kartu breakdown + alur 3 langkah Tambah Wallet), **Filter Transaksi modern** (pencarian + quick chips + periode bulan ada data + banner `Belum dikategorikan`), **Pemisah Ribuan Titik Otomatis** berhuruf tebal hitam di semua input nominal, **Loading Skeleton**, **Popup Aksi Cepat via Portal** (bebas z-index bug), ikon SVG seragam, serta **Panduan Praktek Interaktif** di tengah layar.
- **Dashboard Interaktif & Target Gaji di Menu (`/target-gaji`)**: Barometer kesehatan kas animasi + panduan batas aman pengeluaran (`<=70%`), target tabungan (`>=20%`), serta batas belanja harian sehat. Form pengaturan **Target Gaji & Alokasi 50/30/20** dipindahkan rapi ke Menu (`/target-gaji`) sehingga Beranda tampil bersih menampilkan output progres & kesehatan kas saja.
- **Sistem Design & Panduan Interaktif Global (`icons.tsx`, `back-button.tsx`, `stepper.tsx`, `mini-tutorial.tsx`, `wallet-guide-actions.tsx`, `tx-guide-button.tsx`)**: tombol & ikon SVG seragam (`primary/secondary/outline/ghost/danger/success`), header dengan tombol `← Kembali` khusus & konfirmasi perubahan belum disimpan (`confirmUnsaved`), stepper responsif 3 langkah di `/struk` & `/wallet/baru`, **popup Panduan & Tujuan** interaktif di `/wallet` & `/transaksi/baru`, guard ramah saat `Transfer Antar Wallet` dengan `< 2` wallet, **Simulasi Perubahan Saldo real-time** di form transaksi, **Verified Badge biru premium** pada profil user, sapaan tutorial onboarding personal dengan nama user, serta signature **Developed by Yudha Maulana Wibisono** beranimasi cahaya ala Elsavapick.
- **Impor Mutasi BCA (PDF) 100% Client-Side + Bulk CSV**: pembacaan PDF langsung di browser (`unpdf`), validasi ketat format BCA (menolak bank lain/invoice/scan kosong), verifikasi checksum otomatis terhadap ringkasan BCA, deteksi top-up/ATM/transfer sendiri, penanganan transaksi identik sah di hari yang sama (`(#2)`), serta notifikasi popup berhasil/gagal.
- **Scan Struk & Catat Satuan (`/struk`, 100% Client-Side OCR)**: upload screenshot bukti transfer (myBCA, m-BCA, Mandiri, BRI, GoPay, QRIS) atau tempel teks, otomatis membaca nominal, tanggal/jam, nama penerima, rekening tujuan, jenis transaksi, sumber dana, dan nomor referensi (`tesseract.js`), ditambah pilihan alokasi sumber saldo (`Dari Gaji Bulanan`, dll.) dan pos goals yang otomatis disusun menjadi teks ringkasan & catatan terstruktur.
- **Operasional & pemulihan (`vercel.json`, `/api/health`, `/api/cron/reconcile`, `error.tsx`, `global-error.tsx`)**: region Singapore (`sin1`), health check DB, cron rekonsiliasi harian jam 03:00 WIB, dan halaman error boundary berbahasa Indonesia.
- **CI & Dokumentasi**: `.github/workflows/ci.yml`, template Issue/PR, [DEPLOY-VERCEL-DOMAIN.md](DEPLOY-VERCEL-DOMAIN.md), [EMAIL-AUTOMATION-PLAN.md](EMAIL-AUTOMATION-PLAN.md), dan [MULTI-USER-GOALS-PLAN.md](MULTI-USER-GOALS-PLAN.md).

---

## Fase 2 bagian A (6 Desember 2026)

Pegangan: [TEST-CASES-FASE2.md](TEST-CASES-FASE2.md), ditulis sebelum coding.

| Jenis test | Jumlah | Hasil |
|---|---|---|
| Test otomatis (`npm test`) di PGlite: 122 lama + 61 baru | 183 | **183 lulus, 0 gagal** |
| Test otomatis yang sama di PostgreSQL 16 sungguhan | 183 | **183 lulus, 0 gagal** |
| Skenario browser fase 2 (Chrome, layar HP 390 px, mode production + PostgreSQL) | 20 | **20 lulus, 0 gagal** |
| Type check, lint, build production | — | Bersih / berhasil |

**Bug mayor yang tersisa: tidak ada yang ditemukan.** Semua test fase 1 tetap lulus, jadi fitur lama tidak rusak.

### Yang baru bisa dipakai

| Fitur | Di mana | Catatan |
|---|---|---|
| Workspace **Usaha** | Menu → Usaha | Kategori usaha bawaan otomatis: Penjualan (Omzet), Bahan Baku (HPP), Gaji/Sewa/Listrik (Biaya operasional), Pajak, dll |
| Pemilih **Semua / Pribadi / Usaha** | Beranda, Transaksi, Kategori, Hutang, Log | Di tampilan satu buku, transfer dari buku lain tampil terpisah, bukan pemasukan |
| Transfer **Setoran modal / Pinjaman pemilik / Prive / Pengembalian pinjaman** | Tambah → Transfer, pilih wallet Pribadi dan Usaha | Pilihan jenis muncul otomatis kalau wallet asal dan tujuan beda buku. Arah yang salah ditolak |
| **Ringkasan usaha** (laba rugi) | Menu → Usaha → nama usaha | Omzet, HPP, laba kotor, biaya, pajak, laba bersih, margin, modal, prive, hutang ke pemilik, arus kas, piutang/hutang berjalan. Bisa pindah bulan |
| **Refund** | Buka transaksi pemasukan/pengeluaran → Catat refund | Mengurangi pengeluaran/omzet kategori asli. Tidak bisa melebihi nominal asli |
| **Hutang piutang** + cicilan | Menu → Hutang piutang | Bisa di buku Pribadi (pinjam ke teman) maupun Usaha. Status Belum dibayar → Sebagian → Lunas, tanda jatuh tempo |
| **Log aktivitas** | Menu → Log aktivitas | Siapa mengubah apa dan kapan |
| Kelompok laporan kategori | Kategori → pilih buku usaha | Tentukan kategori masuk Omzet, HPP, Biaya operasional, Pajak, dll |

### Hasil per bagian TEST-CASES-FASE2

| Bagian | Fokus | Test otomatis | Hasil |
|---|---|---|---|
| 11. Workspace Usaha | buat, nama ganda, ganti nama, isolasi, kelompok laporan | 8 | Lulus |
| 12. Pemilih konteks | Semua = Pribadi + Usaha, transfer antar buku, ID milik orang lain | 3 | Lulus |
| 13. Transfer pribadi ↔ usaha | modal, pinjaman, prive, pengembalian, arah salah, hapus/pulihkan, ubah jenis | 10 | Lulus |
| 14. Refund | omzet/pengeluaran turun, melebihi asli, 2 refund bersamaan, hapus/pulihkan ikut, edit asli | 12 | Lulus |
| 15. Laba rugi | contoh blueprint (laba bersih Rp4.320.000), omzet 0 → "—", subkategori, beda bulan, transfer tidak ikut | 7 | Lulus |
| 16. Hutang piutang | sebagian/lunas, melebihi sisa, 2 bayar bersamaan, hapus/pulihkan/edit pembayaran, kontak dobel, isolasi, klik ganda | 18 | Lulus |
| 17. Log aktivitas | isi log, isolasi antar user, paging, rekonsiliasi | 3 | Lulus |
| 18. Rekonsiliasi | 4 pengecekan baru (refund, pembayaran, hutang pemilik) | tersebar | Lulus |

### Skenario browser fase 2 (20)

buat usaha "Warung Kopi" → nama ganda ditolak → wallet Pribadi Rp10jt + Kas Warung Rp500rb → **Beranda Semua Rp10.500.000, tab Warung Kopi Rp500.000** → setoran modal Rp2jt → pinjaman pemilik Rp1jt → pengembalian Rp1,5jt **ditolak** → penjualan Rp1,8jt, bahan baku Rp700rb, sewa Rp650rb → **ringkasan: laba kotor Rp1,1jt, laba bersih Rp450rb, margin 25%, modal Rp2jt, hutang ke pemilik Rp1jt** → refund penjualan Rp200rb → omzet Rp1,6jt → refund melebihi asli ditolak → piutang Rp1,2jt ke Pak Andi → bayar Rp500rb → **Sebagian, sisa Rp700rb** → bayar Rp800rb ditolak → **saldo Kas Warung tepat Rp4.250.000** → kategori usaha menampilkan HPP/Biaya operasional → log aktivitas lengkap → rekonsiliasi 0 masalah → **user kedua membuka ringkasan usaha & hutang user pertama: 404, log & hutang kosong** → tidak ada error JavaScript.

### Keputusan desain yang perlu kamu tahu

| Hal | Yang dibuat | Alasan |
|---|---|---|
| Hutang usaha ke pemilik | Dihitung dari transfer "Pinjaman pemilik" − "Pengembalian pinjaman", tidak disimpan di tabel hutang | Sama seperti saldo: tidak ada angka yang bisa "lupa diperbarui". Menghapus transfer otomatis memperbarui hutangnya |
| Hutang piutang di buku Pribadi | Diizinkan | Blueprint menaruhnya di usaha, tapi "pinjam ke teman" juga sering dipakai sehari-hari |
| Membayar hutang/piutang | Dicatat sebagai pemasukan/pengeluaran biasa dengan kategori pilihanmu (default "Penerimaan Piutang") | Sesuai basis kas di blueprint F.6 dan F.9 |
| Refund transaksi pembayaran hutang | Tidak bisa | Cukup hapus pembayarannya; sisa hutang otomatis kembali |

### Belum dibuat di fase 2 (jujur)

| Fitur | Alasan |
|---|---|
| **Undang anggota tim + role** (Owner/Admin/Finance/Viewer) | Butuh email undangan sungguhan, jadi menunggu domain dan Resend aktif (lihat SETUP-NEON-EMAIL.md). Pengecekan izin per role di server sudah ada sejak fase 1 |
| Centang "Dibayar pakai uang pribadi" saat catat pengeluaran usaha (F.5 kasus khusus) | Untuk sekarang: catat transfer "Setoran modal" lalu pengeluarannya |
| Arsip / hapus workspace usaha | Ganti nama sudah bisa |

### Database

Ada 3 tabel baru: `contacts`, `debts`, `debt_payments` (file `drizzle/0001_fase2.sql`). Kalau memakai database lokal (tanpa `DATABASE_URL`), tabelnya dibuat **otomatis** saat `npm run dev`; data lama tetap aman. Kalau nanti sudah pakai Neon, jalankan `npm run db:migrate` sekali.

---

## Fase 1 (build pertama)

> Tanggal: 3 Desember 2026
> Pegangan: [TEST-CASES.md](TEST-CASES.md) (ditulis sebelum coding)

## Ringkasan

| Jenis test | Jumlah | Hasil |
|---|---|---|
| Test otomatis (`npm test`) di PGlite | 122 | **122 lulus, 0 gagal** |
| Test otomatis yang sama di PostgreSQL 16 sungguhan | 122 | **122 lulus, 0 gagal** |
| Skenario browser (Chromium, layar HP 390 px), mode production + PostgreSQL | 28 | **28 lulus, 0 gagal** |
| Type check (`npm run typecheck`) dan lint (`npm run lint`) | — | Bersih, 0 error |
| Build production (`npm run build`) | — | Berhasil |

**Bug mayor yang tersisa: tidak ada yang ditemukan.** Artinya semua test case bertanda Mayor di bagian 1–10 yang masuk cakupan build ini lulus. Ini bukan jaminan 100% bebas bug, jadi tetap coba sendiri dan laporkan kalau ada yang aneh.

## Bug yang ditemukan dan sudah diperbaiki selama pengujian

| # | Masalah | Dampak kalau tidak diperbaiki | Perbaikan |
|---|---|---|---|
| 1 | Build production gagal karena halaman mencoba membaca database saat proses build | Aplikasi tidak bisa di-deploy | Halaman login-wajib ditandai dinamis sebelum menyentuh database |
| 2 | Di mode production, batas permintaan bawaan Better Auth (3 login per 10 detik) memotong percobaan sebelum penguncian akun bekerja | AC-03 (5x salah = kunci 15 menit) tidak terpenuhi, user hanya melihat pesan "terlalu banyak permintaan" | Batas per IP dilonggarkan (15 per menit), penguncian per akun yang bekerja lebih dulu. Sudah dites ulang di browser: lulus |
| 3 | Tombol "Simpan semua" di impor bisa menyimpan file yang sama dua kali kalau ditekan ganda / sinyal lemah | Transaksi dobel, saldo salah | Kunci anti-dobel per pratinjau. Ada test baru: 2 klik bersamaan = 1 impor |
| 4 | Mengedit transaksi lama yang kategorinya sudah diarsip memaksa user memilih kategori lain | Mengganggu, bisa membuat user salah pilih kategori | Kategori lama tetap muncul di form edit, ditandai "(diarsip)" |

## Hasil per bagian TEST-CASES

| Bagian | Fokus | Test otomatis | Hasil |
|---|---|---|---|
| 1. Validasi nominal | "25.000", "Rp 1.250.000,00", "25rb", 0, minus, huruf, sen, batas atas | 14 | Lulus |
| 2. Akurasi saldo wallet | saldo awal, edit/hapus/pulihkan, pindah wallet, adjustment, arsip, negatif | 14 | Lulus |
| 3. Transaksi | kategori salah/workspace lain, tanggal, klik ganda, zona waktu WIB, cari, filter, audit, Sampah 30 hari | 17 | Lulus |
| 4. Transfer tanpa hitung ganda | total tetap, 2 kaki, biaya admin, hapus/pulihkan, edit, rollback saat error | 15 | Lulus |
| 5. Kategori | subkategori, hapus terpakai, gabung, ubah jenis, arsip | 9 | Lulus |
| 6. Isolasi data antar user | baca/ubah/hapus/impor milik user lain, dashboard, pencarian | 8 (± 30 pengecekan) | Lulus |
| 7. Akun dan email | daftar, email ganda, password pendek, belum verifikasi, kunci 5x, reset 1 jam, logout | 8 | Lulus |
| 8. Impor CSV | 100 baris, error per baris, duplikat, batalkan, atomik, aturan kata kunci, Debit/Kredit, format campuran | 20 | Lulus |
| 9–10. Dashboard, audit | total, net cash flow, kategori terbesar, audit log, Sampah 30 hari | tersebar di atas | Lulus |
| Parser CSV dan zona waktu | | 17 (11 + 6) | Lulus |

Daftar lengkap nama test bisa dilihat dengan `npx vitest run --reporter=verbose`. Setiap nama test diawali ID dari TEST-CASES (misalnya `TC-080`).

## Skenario browser (28)

Dijalankan otomatis dengan Playwright di layar HP, server mode production, database PostgreSQL:

daftar → login sebelum verifikasi ditolak → link verifikasi muncul di log → klik link langsung masuk → buat 3 wallet → nama wallet ganda ditolak → catat pengeluaran → nominal 0 ditolak → transfer Rp1.000.000 + biaya admin Rp6.500 → transfer ke wallet sama ditolak → **dashboard: total Rp5.268.500 dan pengeluaran Rp31.500 (transfer tidak dihitung ganda)** → saldo tiap wallet benar → impor CSV (Siap 2, Perlu dicek 1, Error 1) → simpan 3 baris → saldo naik tepat → batalkan impor → saldo kembali tepat → hapus transaksi → pulihkan dari Sampah → hapus kategori terpakai ditolak → **user kedua membuka URL transaksi & wallet user pertama: 404** → dashboard user kedua Rp0 → logout → halaman terkunci → lupa password → password lama ditolak, baru diterima → 5x salah → dikunci 15 menit walau password benar → tidak ada error JavaScript.

## Perbedaan dari blueprint yang perlu kamu tahu

| Blueprint | Yang dibuat | Alasan |
|---|---|---|
| Supabase Auth + RLS | Better Auth + pengecekan kepemilikan di server (`src/server/access.ts`) | Database Neon. Isolasi diuji dengan 8 test khusus. Row Level Security di level database bisa ditambahkan nanti sebagai lapisan kedua. |
| AC-02: daftar email yang sudah ada → pesan "Email sudah digunakan" | Layar menampilkan "cek email kamu", dan pemilik asli email mendapat email pemberitahuan. Akun baru **tidak** dibuat. | Supaya orang lain tidak bisa mengecek email siapa saja yang terdaftar di Kasfolio (praktik keamanan standar). Bisa diubah ke versi blueprint kalau kamu lebih suka. |
| Impor file Excel `.xlsx` | Impor **CSV** (Excel: File → Save As → CSV) | Build pertama. Dukungan `.xlsx` langsung menyusul. |
| Transaksi bertanggal masa depan | Diberi status "terjadwal" dan **ikut** dihitung di saldo | Mengikuti rumus blueprint F.2 (semua transaksi aktif). Kalau kamu ingin transaksi masa depan tidak mengurangi saldo hari ini, bilang saja. |

## Belum dibuat di build ini (jujur)

| Fitur Fase 1 | Status |
|---|---|
| Upload foto struk (AC-27) | Belum. Neon tidak menyimpan file, perlu memilih layanan penyimpanan (Vercel Blob atau Cloudflare R2). Tabelnya sudah disiapkan. |
| Login dengan Google | Belum. Butuh domain final dan akun Google Cloud. |
| Tag transaksi | Tabel sudah ada, tampilan belum. |
| Rekonsiliasi harian terjadwal | Fungsinya ada (`npm run reconcile`) dan dipakai di test. Penjadwalannya dipasang saat deploy. |
| Mode offline PWA | Aplikasi bisa dipasang ke layar HP (manifest + ikon), tapi belum bisa dipakai tanpa internet. |
| Mode gelap | Mengikuti pengaturan HP/laptop otomatis. Belum ada tombol manual. |

## Cara mengulang test sendiri

```
npm install
npm test
```

Hasil yang diharapkan di akhir: `Tests  183 passed (183)`.
