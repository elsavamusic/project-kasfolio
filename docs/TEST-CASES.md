# Kasfolio — Test Case Fase 1 (Positif dan Negatif)

> Dibuat **sebelum coding** sebagai pegangan: aplikasi dianggap benar kalau semua test di sini lulus.
> Sumber: Blueprint bagian F (Business Rules), G (Edge Case), dan I (Acceptance Criteria bertanda F1).
> Tanggal: 3 Desember 2026
> **Hasil pengujian:** lihat [HASIL-TEST.md](HASIL-TEST.md). Nama setiap test otomatis diawali ID di bawah (misalnya `TC-080`).

## Cara membaca

- **Positif (P)** = pemakaian normal, hasilnya harus berhasil.
- **Negatif (N)** = input salah atau tindakan terlarang, hasilnya harus **ditolak dengan rapi** (tidak crash, tidak ada data rusak).
- **Prioritas**: **Mayor** = kalau gagal, angka uang salah atau data bocor. **Minor** = mengganggu tapi uang tetap benar.
- **Otomatis** = dicek oleh test otomatis (`npm test`). **Manual** = dicek dengan klik di browser.
- Kolom **Ref** menunjuk ID di blueprint (AC-xx = Acceptance Criteria, G2-x = skenario G.2).

Rumus yang dipakai di semua test:

```
Saldo wallet   = Σ (amount × direction) semua transaksi aktif di wallet itu
Pemasukan      = Σ income
Pengeluaran    = Σ expense − Σ refund atas expense
Net cash flow  = Pemasukan − Pengeluaran   (transfer, adjustment, saldo awal TIDAK ikut)
Total saldo    = Σ saldo wallet aktif yang "masuk total saldo"
```

---

## 1. Validasi nominal (uang)

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-001 | P | Input `25000` | Disimpan 25000 | Mayor | G.1 |
| TC-002 | P | Input `25.000`, `25,000`, `Rp25.000`, `Rp 25.000` | Semua jadi 25000 | Mayor | G.1 |
| TC-003 | P | Input `25rb`, `25 ribu`, `1,5jt`, `2jt` | 25000, 25000, 1500000, 2000000 | Minor | G.1 |
| TC-004 | P | Input `Rp 1.250.000,00` (gaya bank) | 1250000 | Mayor | G2-36 |
| TC-005 | P | Input `999999999999` (batas atas) | Diterima | Minor | G.1 |
| TC-006 | N | Nominal kosong | Ditolak "Nominal wajib diisi" | Mayor | AC-21 |
| TC-007 | N | Nominal `0` | Ditolak "Nominal harus lebih dari 0" | Mayor | AC-21 |
| TC-008 | N | Nominal `-5000` di form transaksi | Ditolak | Mayor | AC-21 |
| TC-009 | N | Nominal `1000000000000` (lebih dari batas) | Ditolak "Nominal terlalu besar" | Mayor | G.1 |
| TC-010 | N | Nominal `abc`, `12a`, `1.2.3,4,5` | Ditolak "Format nominal tidak dikenali" | Mayor | G.1 |
| TC-011 | N | Nominal pecahan `25000,50` | Ditolak (rupiah tanpa sen) | Minor | F.1 |
| TC-012 | N | Nominal dikirim langsung ke server sebagai angka desimal/teks aneh (melewati form) | Server tetap menolak | Mayor | F.1 |

## 2. Akurasi saldo wallet

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-020 | P | Buat wallet "Jago" saldo awal 1.000.000 | Saldo 1.000.000, total saldo naik 1.000.000, ada 1 baris ledger `opening` | Mayor | AC-10, D.2 |
| TC-021 | P | Wallet Cash 300.000, expense 25.000 | Saldo 275.000, pengeluaran bulan ini +25.000 | Mayor | AC-20 |
| TC-022 | P | Income 100.000 lalu dihapus | Saldo kembali seperti semula | Mayor | G2-1 |
| TC-023 | P | Transaksi di Sampah dipulihkan | Saldo dan laporan kembali seperti sebelum dihapus | Mayor | AC-23 |
| TC-024 | P | Edit nominal transaksi 3 bulan lalu dari 50.000 ke 80.000 | Saldo sekarang turun 30.000 lagi | Mayor | G2-2 |
| TC-025 | P | Edit: pindah transaksi expense 40.000 dari wallet A ke B | A naik 40.000, B turun 40.000 | Mayor | G2-3 |
| TC-026 | P | Saldo awal diubah dari 1.000.000 ke 1.500.000 setelah ada transaksi | Saldo berjalan naik 500.000 | Mayor | G2-5 |
| TC-027 | P | Saldo awal negatif (kartu kredit −2.000.000) | Saldo −2.000.000, baris opening direction −1 | Minor | F.2 |
| TC-028 | P | Expense membuat saldo Cash jadi negatif | Tetap tersimpan, wallet ditandai peringatan "saldo negatif" | Mayor | G2-7 |
| TC-029 | P | Adjustment: saldo asli 950.000, saldo app 1.000.000, alasan diisi | 1 transaksi adjustment −50.000, saldo jadi 950.000 | Mayor | F.8 |
| TC-030 | N | Adjustment tanpa alasan | Ditolak | Minor | F.8 |
| TC-031 | N | Adjustment dengan saldo sama dengan saldo sekarang | Ditolak "Tidak ada selisih" | Minor | F.8 |
| TC-032 | P | Adjustment dan saldo awal tidak muncul di pemasukan/pengeluaran | Laporan tidak berubah | Mayor | G2-20, AC-72 |
| TC-033 | P | Rekonsiliasi: untuk semua wallet, saldo dari fungsi saldo = Σ ledger dihitung ulang manual | Selisih 0 | Mayor | AC-111 |
| TC-034 | P | Wallet "masuk total saldo" = tidak | Saldonya tidak ikut total dashboard | Mayor | AC-14 |
| TC-035 | P | Wallet diarsip | Tidak muncul di pilihan form transaksi baru, riwayat dan laporan tetap ada | Mayor | AC-13 |
| TC-036 | N | Simpan transaksi ke wallet yang sudah diarsip (lewat panggilan langsung) | Ditolak | Mayor | G.1 |
| TC-037 | N | Hapus wallet yang sudah punya transaksi (selain saldo awal) | Ditolak, hanya bisa arsip | Mayor | AC-12 |
| TC-038 | P | Hapus wallet tanpa transaksi | Berhasil | Minor | C.4 |
| TC-039 | N | Nama wallet sama dengan yang ada (beda huruf besar/kecil, misal "bca" vs "BCA") | Ditolak "Nama wallet sudah dipakai" | Minor | AC-11 |
| TC-040 | N | Nama wallet kosong / > 50 karakter | Ditolak | Minor | G.1 |
| TC-041 | P | Saldo awal bertanggal setelah transaksi pertama | Tetap tersimpan, muncul peringatan | Minor | G2-6 |

## 3. Transaksi (pemasukan dan pengeluaran)

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-050 | P | Income Gaji 8.000.000 | Saldo +8.000.000, pemasukan +8.000.000 | Mayor | F.3 |
| TC-051 | N | Income tanpa kategori | Ditolak "Kategori wajib" | Mayor | G.1 |
| TC-052 | N | Income memakai kategori jenis pengeluaran | Ditolak "Kategori tidak cocok" | Mayor | F.10 |
| TC-053 | N | Transaksi memakai kategori dari workspace lain | Ditolak | Mayor | F.10, AC-43 |
| TC-054 | N | Transaksi memakai kategori yang diarsip | Ditolak | Minor | F.10 |
| TC-055 | P | Tanggal masa lalu | Diterima, status `cleared` | Minor | G.1 |
| TC-056 | P | Tanggal masa depan ≤ 1 tahun | Diterima, status `pending` | Minor | G.1 |
| TC-057 | N | Tanggal masa depan > 1 tahun | Ditolak | Minor | G.1 |
| TC-058 | N | Tanggal kosong / tidak valid | Ditolak | Minor | G.1 |
| TC-059 | N | Deskripsi > 200 karakter | Ditolak | Minor | G.1 |
| TC-060 | P | Tombol simpan ditekan 2 kali (idempotency key sama) | Hanya 1 transaksi tersimpan | Mayor | AC-24, G2-8 |
| TC-061 | P | Hapus transaksi | Pindah ke Sampah, saldo kembali, audit log berisi data sebelum dihapus | Mayor | AC-22 |
| TC-062 | P | Transaksi jam 23:30 WIB 30 November | Masuk laporan November, bukan Desember | Mayor | AC-28, G2-25 |
| TC-063 | P | Transaksi jam 00:30 WIB 1 Desember (= 30 Nov 17:30 UTC) | Masuk laporan Desember | Mayor | AC-28 |
| TC-064 | P | Edit transaksi pindah ke wallet di workspace lain dengan kategori baru yang cocok | Berhasil | Minor | G2-4 |
| TC-065 | N | Edit transaksi pindah ke wallet workspace lain tetapi kategori lama tetap | Ditolak "Ganti kategori" | Mayor | G2-4 |
| TC-066 | N | Edit transaksi yang sudah diubah orang/tab lain (versi lama) | Ditolak "Data sudah berubah, muat ulang" | Minor | G2-33 |
| TC-067 | P | Cari "indomaret" | Muncul transaksi yang deskripsi atau catatannya mengandung "Indomaret"/"INDOMARET" | Minor | AC-25 |
| TC-068 | P | Filter wallet + kategori + periode digabung | Hanya yang memenuhi semua filter; total di atas = jumlah yang tampil | Mayor | AC-26 |
| TC-069 | N | Filter tanggal akhir < tanggal awal | Ditolak dengan pesan | Minor | G2-28 |
| TC-070 | P | Transaksi terhapus/void | Tidak ikut saldo, dashboard, pencarian biasa | Mayor | F.1 |

## 4. Transfer (tanpa hitung ganda)

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-080 | P | BCA 5.000.000, Jago 0, transfer 1.000.000 BCA → Jago | BCA 4.000.000, Jago 1.000.000, **total tetap 5.000.000**, pemasukan dan pengeluaran bulan ini **tidak berubah** | Mayor | AC-30 |
| TC-081 | P | Setelah transfer dibuat | Tepat 2 baris (`transfer_out` −1, `transfer_in` +1), `transfer_id` sama, nominal sama | Mayor | AC-31 |
| TC-082 | P | Transfer dengan biaya admin 6.500 | Total saldo turun 6.500 saja, pengeluaran kategori "Biaya Admin" +6.500, kedua kaki tetap sama nominalnya | Mayor | AC-32, G2-12 |
| TC-083 | P | Hapus salah satu kaki transfer | Kaki lain, baris transfer, dan biaya adminnya ikut terhapus | Mayor | AC-33, G2-10 |
| TC-084 | P | Pulihkan transfer dari Sampah | Kedua kaki kembali bersamaan | Mayor | F.4 |
| TC-085 | P | Edit nominal transfer 1.000.000 → 750.000 | Kedua kaki jadi 750.000 bersamaan | Mayor | G2-11 |
| TC-086 | N | Wallet asal = wallet tujuan | Ditolak | Mayor | AC-34, G2-9 |
| TC-087 | N | Transfer ke wallet milik user lain | Ditolak (wallet tidak ditemukan) | Mayor | AC-05 |
| TC-088 | P | Wallet tujuan diarsip setelah transfer | Riwayat transfer tetap terlihat | Minor | G2-15 |
| TC-089 | P | Error di tengah penyimpanan transfer (disimulasikan) | Tidak ada kaki yatim, tidak ada baris tersimpan (rollback) | Mayor | G2-16 |
| TC-090 | P | Rekonsiliasi: setiap `transfer_id` punya tepat 2 kaki aktif dengan nominal sama, atau 0 | Lulus | Mayor | G.3 |
| TC-091 | N | Edit transfer lewat form transaksi biasa (ubah jadi income) | Ditolak, transfer hanya diedit lewat form transfer | Mayor | F.4 |
| TC-092 | N | Transfer dari wallet yang diarsip | Ditolak | Minor | G.1 |

## 5. Kategori

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-100 | P | User baru daftar | Workspace "Pribadi" + kategori default (termasuk "Belum dikategorikan" dan "Biaya Admin") otomatis ada | Mayor | AC-01 |
| TC-101 | P | Buat "Kopi" sebagai subkategori "Makanan" | Tampil di bawah Makanan; pengeluaran Kopi ikut dijumlahkan ke Makanan di "kategori terbesar" | Mayor | AC-40 |
| TC-102 | N | Subkategori dari subkategori (level 3) | Ditolak | Minor | F.10 |
| TC-103 | N | Subkategori dengan jenis berbeda dari induk | Ditolak | Minor | D.6 |
| TC-104 | N | Nama kategori duplikat di level yang sama (beda huruf besar/kecil) | Ditolak | Minor | D.6 |
| TC-105 | N | Hapus kategori yang sudah dipakai | Ditolak, ditawarkan Arsipkan atau Gabungkan | Mayor | AC-41 |
| TC-106 | P | Hapus kategori yang belum dipakai | Berhasil | Minor | F.10 |
| TC-107 | P | Gabung kategori A ke B | Semua transaksi A pindah ke B, total laporan tidak berubah, tercatat di audit log | Mayor | AC-42 |
| TC-108 | N | Gabung kategori ke dirinya sendiri / ke jenis berbeda | Ditolak | Minor | F.10 |
| TC-109 | N | Ubah jenis kategori yang sudah dipakai | Ditolak | Mayor | G2-23 |
| TC-110 | P | Arsip kategori induk | Subkategori ikut diarsip | Minor | G2-24 |
| TC-111 | P | Ubah warna/ikon kategori | Tampil di semua transaksi terkait (karena dibaca lewat relasi) | Minor | AC-44 |
| TC-112 | P | Daftar kategori di form wallet Pribadi | Hanya kategori Pribadi dengan jenis yang sesuai | Mayor | AC-43 |

## 6. Isolasi data antar user (keamanan)

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-120 | N | User A membuka transaksi milik B lewat ID | "Tidak ditemukan" (404), tidak ada data B terkirim | Mayor | AC-05, G2-29 |
| TC-121 | N | User A membuka wallet milik B lewat ID | 404 | Mayor | AC-05 |
| TC-122 | N | A mengedit / menghapus / memulihkan transaksi B | 404, data B tidak berubah | Mayor | AC-05 |
| TC-123 | N | A membuat transaksi ke wallet B | Ditolak | Mayor | AC-05 |
| TC-124 | N | A memakai kategori B di transaksinya | Ditolak | Mayor | F.10 |
| TC-125 | N | A mengarsip / mengubah wallet atau kategori B | 404 | Mayor | AC-05 |
| TC-126 | N | A membatalkan batch impor milik B | 404, transaksi B tetap | Mayor | AC-05 |
| TC-127 | P | Dashboard, daftar transaksi, pencarian A | Hanya data A, walau B punya transaksi dengan kata yang sama | Mayor | E.5 |
| TC-128 | N | Halaman butuh login dibuka tanpa login | Diarahkan ke /login | Mayor | AC-06 |
| TC-129 | P | Logout | Sesi berakhir, halaman butuh login mengarah ke /login | Mayor | AC-06 |

## 7. Akun dan email

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-140 | P | Daftar email baru, password 8+ karakter | Akun dibuat, email verifikasi terkirim (di development: tampil di log terminal) | Mayor | AC-01 |
| TC-141 | N | Daftar dengan email yang sudah terdaftar | Ditolak, tidak ada akun baru | Mayor | AC-02 |
| TC-142 | N | Password < 8 karakter | Ditolak | Mayor | C.2 |
| TC-143 | N | Login sebelum verifikasi email | Ditolak, diminta cek email | Minor | D.1 |
| TC-144 | N | Login salah 5 kali berturut-turut | Percobaan ke-6 dikunci 15 menit, walau password benar | Mayor | AC-03 |
| TC-145 | P | Login benar setelah kurang dari 5 kali salah | Berhasil, hitungan gagal di-reset | Minor | AC-03 |
| TC-146 | P | Lupa password | Link reset (berlaku 1 jam) terkirim; setelah diganti, password lama tidak bisa dipakai | Mayor | AC-04 |
| TC-147 | N | Link reset yang sudah dipakai / kedaluwarsa | Ditolak | Mayor | AC-04 |
| TC-148 | N | Minta reset untuk email yang tidak terdaftar | Pesan sama seperti email terdaftar (tidak membocorkan email mana yang ada) | Minor | Keamanan |

## 8. Impor CSV

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-160 | P | CSV template 100 baris valid, dikonfirmasi | 100 transaksi tersimpan dengan `import_batch_id` sama | Mayor | AC-80 |
| TC-161 | P | Saldo setelah impor | Saldo wallet = saldo sebelum + Σ pemasukan − Σ pengeluaran file | Mayor | AC-80 |
| TC-162 | N | 3 baris error (tanggal salah, nominal 0, nominal huruf) | Pratinjau menandai 3 baris itu dengan alasan, baris lain tetap bisa diimpor | Mayor | AC-81 |
| TC-163 | P | Baris sama dengan transaksi yang sudah ada (tanggal, nominal, deskripsi) | Ditandai "Kemungkinan duplikat", default tidak diimpor | Mayor | AC-82, G2-37 |
| TC-164 | P | Baris sama muncul 2 kali di file | Baris kedua ditandai duplikat | Mayor | 2.4.E |
| TC-165 | P | User centang "tetap impor" pada duplikat | Ikut diimpor | Minor | 2.4.E |
| TC-166 | P | Batalkan impor | Semua transaksi batch terhapus, saldo kembali seperti sebelum impor | Mayor | AC-83, G2-40 |
| TC-167 | N | Batalkan impor yang sudah dibatalkan | Ditolak | Minor | AC-83 |
| TC-168 | P | Error saat menyimpan (disimulasikan di tengah) | Tidak ada satu baris pun tersimpan (atomik) | Mayor | AC-84 |
| TC-169 | P | Aturan "grab" → Transportasi, deskripsi "GRAB* A-12345" | Kategori Transportasi, status Siap | Mayor | AC-85 |
| TC-170 | P | File mutasi dengan kolom Debit dan Kredit | Debit = pengeluaran, Kredit = pemasukan | Mayor | AC-86 |
| TC-171 | P | Nominal dengan tanda DB/CR | DB = pengeluaran, CR = pemasukan | Minor | 2.4.B |
| TC-172 | P | Nominal minus tanpa kolom jenis | Pengeluaran | Minor | 2.4.D |
| TC-173 | P | Koreksi kategori + pilih "Selalu" | Aturan baru tersimpan dan dipakai di impor berikutnya | Minor | AC-87 |
| TC-174 | P | Baris tanpa kategori cocok | Status "Perlu dicek", kategori "Belum dikategorikan", tetap bisa diimpor | Mayor | AC-88 |
| TC-175 | P | Kategori di pratinjau | Hanya kategori dari workspace wallet tujuan | Mayor | AC-89 |
| TC-176 | P | Tanggal campur `01/11/2026` (hari/bulan/tahun) dan `2026-11-01` | Keduanya 1 November 2026 | Mayor | G2-35 |
| TC-177 | N | Tanggal `31/02/2026` atau `2026-13-01` | Baris error "Tanggal tidak valid" | Mayor | G2-35 |
| TC-178 | P | Nominal `Rp 1.250.000,00` | 1250000 | Mayor | G2-36 |
| TC-179 | P | CSV pakai titik koma `;` (Excel Indonesia) | Terbaca benar | Mayor | 2.4 |
| TC-180 | P | Teks berisi koma dalam tanda kutip `"Makan, minum"` | Terbaca satu kolom | Minor | CSV |
| TC-181 | N | File kosong / hanya header | Ditolak "File tidak berisi data" | Minor | 2.4 |
| TC-182 | N | File > 5.000 baris atau > 5 MB | Ditolak dengan pesan | Minor | 2.4.C |
| TC-183 | N | Kolom wajib (tanggal/deskripsi/nominal) tidak ditemukan dan tidak dipetakan | Ditolak, diminta memetakan kolom | Mayor | 2.4.B |
| TC-184 | P | Pemetaan kolom manual (Tgl, Keterangan, Jumlah) | Terbaca seperti template | Minor | 2.4.B |
| TC-185 | N | Impor ke wallet diarsip / milik user lain | Ditolak | Mayor | AC-05 |
| TC-186 | P | Isi sel diawali `=`, `+`, `@` (formula Excel berbahaya) | Disimpan sebagai teks biasa, tidak dieksekusi | Minor | Keamanan |
| TC-187 | P | File dengan BOM UTF-8 (hasil simpan Excel) | Header tetap terbaca | Minor | CSV |

## 9. Dashboard

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-200 | P | Total saldo | = Σ saldo wallet aktif yang masuk total | Mayor | AC-70 |
| TC-201 | P | Net cash flow bulan ini | = pemasukan − pengeluaran; transfer, adjustment, saldo awal tidak ikut | Mayor | AC-72 |
| TC-202 | P | 5 kategori pengeluaran terbesar | Urut dari terbesar, subkategori digabung ke induk | Minor | C.3 |
| TC-203 | P | 5 transaksi terakhir | Urut terbaru, tanpa yang terhapus | Minor | C.3 |
| TC-204 | P | Biaya admin transfer | Masuk pengeluaran, transfernya sendiri tidak | Mayor | AC-32 |

## 10. Audit log

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| TC-220 | P | Create/update/delete/restore transaksi, wallet, kategori | Tercatat di audit log dengan user, waktu, data sebelum dan sesudah | Mayor | AC-110 |
| TC-221 | P | Sampah > 30 hari | Tidak tampil di Sampah, jejak di audit log tetap ada | Minor | AC-112 |

---

## Di luar cakupan build pertama Fase 1

Bagian Fase 1 di bawah ini **belum** dibuat di build pertama, dengan alasan jujur. Test-nya ditulis nanti saat fiturnya dibuat.

| Fitur | Alasan ditunda |
|---|---|
| Upload lampiran struk (AC-27) | Neon hanya database, tidak punya penyimpanan file. Perlu layanan tambahan (Vercel Blob atau Cloudflare R2). Dibuat setelah kamu memilih layanannya. |
| Login dengan Google | Butuh akun Google Cloud dan domain final. Mudah ditambah belakangan karena Better Auth sudah mendukungnya. |
| Impor file `.xlsx` langsung | Build pertama menerima CSV (Excel bisa *Save As → CSV*). Dukungan `.xlsx` menyusul. |
| Preset pemetaan kolom tersimpan | Blueprint menaruhnya di Fase 3. |
| Rekonsiliasi harian terjadwal | Fungsinya sudah ada dan dites (TC-033, TC-090); penjadwalannya dipasang saat deploy. |
