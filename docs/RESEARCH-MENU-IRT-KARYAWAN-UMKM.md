# Riset Menu & Roadmap Kasfolio: Ibu Rumah Tangga, Karyawan, dan UMKM

> Disusun: 7 Desember 2026 · Fokus: aplikasi pencatatan keuangan harian & bulanan Indonesia yang simpel di HP, akurat secara akuntansi, dan 100% cocok untuk pemakaian pribadi/keluarga maupun usaha kecil-menengah.

---

## 1. Fitur Inti yang Sudah Aktif & Terverifikasi (197 Automated Tests)

| Kebutuhan | Fitur Kasfolio Saat Ini | Status |
|---|---|---|
| **Multi-buku Pribadi + Usaha** | Workspace `Pribadi` + workspace `Usaha` terpisah + pemilih `Semua / Pribadi / Usaha` | Aktif & Teruji |
| **Multi-Wallet Akurat** | Bank, Cash, E-Wallet, Tabungan, Kartu Kredit (saldo selalu dihitung dari ledger, 0 selisih) | Aktif & Teruji |
| **Impor Mutasi Bulanan BCA (PDF)** | Baca PDF e-Statement BCA 100% di browser, checksum otomatis, deteksi top-up/ATM & duplikat | Aktif (Selisih Rp0) |
| **Scan Struk & Catat Satuan** | Upload screenshot myBCA/QRIS/e-wallet (`/struk`), OCR di browser, alokasi gaji & teks goals | Aktif & Teruji |
| **Barometer Sehat + Target Gaji** | Target Gaji Bulanan tersimpan, 50/30/20, batas belanja harian, sumber Mutasi vs Satuan | Aktif & Teruji |
| **Laba Rugi UMKM** | Omzet, HPP, Laba Kotor, Biaya Operasional, Pajak, Laba Bersih, Margin, Modal, Prive, Hutang Pemilik | Aktif & Teruji |
| **Hutang, Piutang & Refund** | Cicilan sebagian/lunas, jatuh tempo, refund penjualan/pengeluaran | Aktif & Teruji |
| **Laporan Bulanan CSV** | Ekspor per bulan (`?bulan=YYYY-MM`) lengkap dengan catatan & ringkasan total | Aktif & Teruji |

---

## 2. Riset Menu Prioritas Berikutnya Berdasarkan 3 Segmen Pengguna

### A. Untuk **Ibu Rumah Tangga (IRT) & Keuangan Keluarga**
Masalah utama IRT di Indonesia: uang belanja bulanan dari suami sering "menguap" di minggu ke-3 karena pengeluaran receh (pasar, jajan anak, galon, gas, token listrik, belanja online) dan tagihan rutin bulanan sering lupa tanggal jatuh temponya.

| Prioritas | Menu yang Direkomendasikan | Nilai Nyata Sehari-hari |
|---|---|---|
| **P1 (Wajib)** | **Pos Amplop / Anggaran Bulanan (`/anggaran`)** | Bagi uang bulanan ke amplop visual: *Belanja Dapur Rp2,5jt*, *Listrik & Air Rp600rb*, *Anak & Sekolah Rp1jt*, *Jajan/Shopee Rp500rb*. Ada progress bar warna (hijau → kuning 80% → merah >100%) dan peringatan otomatis saat hampir habis. |
| **P1 (Wajib)** | **Tagihan Rutin & Pengingat (`/tagihan`)** | Daftar tagihan bulanan tetap (Listrik PLN, WiFi, Cicilan, SPP, BPJS, Air) dengan tanggal jatuh tempo + tombol **"Sudah Bayar (1-Ketuk)"** yang otomatis mencatat transaksi pengeluaran ke wallet. |
| **P2 (Sangat Berguna)** | **Tabungan & Goals Keluarga (`/goals`)** | Target khusus seperti *Dana Darurat 6× Pengeluaran*, *DP Rumah*, *Pendidikan Anak*, *Liburan*, *Qurban/Lebaran*. Ada target rupiah, target tanggal, setoran rutin bulanan yang disarankan, dan progress bar visual. |
| **P2 (Sangat Berguna)** | **Buku Keluarga Bersama (Suami + Istri)** | 1 workspace keluarga yang bisa diakses akun Yudha & Desti bersamaan, sehingga kelihatan siapa mencatat apa (tercatat di Log Aktivitas) tanpa kirim screenshot manual lewat WA. |

---

### B. Untuk **Karyawan**
Masalah utama karyawan: *paycheck-to-paycheck* (gaji masuk tanggal 25–28 langsung habis bayar cicilan/paylater), susah memantau rasio utang (*Debt Service Ratio*), dan ingin tahu kekayaan bersih (*Net Worth*) naik atau stagnan tiap bulan.

| Prioritas | Menu yang Direkomendasikan | Nilai Nyata Sehari-hari |
|---|---|---|
| **P1 (Wajib)** | **Siklus Tanggal Gajian (Custom Payday Cycle)** | Karyawan gajian tgl 25–28, bukan tgl 1. Opsi *"Mulai bulan keuangan setiap tanggal 25"* agar laporan bulan ini mencerminkan 1 siklus gaji utuh (25 Nov – 24 Des), bukan terpotong kalender. |
| **P1 (Wajib)** | **Rasio Cicilan & Kartu Kredit / PayLater** | Indikator **DSR (Debt Service Ratio)** otomatis: total cicilan bulanan ÷ gaji. Ideal ≤ 30%; beri peringatan bila > 35%. Pantau limit terpakai kartu kredit/PayLater. |
| **P2 (Sangat Berguna)** | **Ringkasan Kekayaan Bersih (*Net Worth*) & Aset** | Total Kas + Tabungan + Investasi (Emas/Reksadana/Saham) dikurangi Total Hutang — grafik tren bulanan apakah kekayaan bersih benar-benar bertumbuh. |
| **P3 (Bonus)** | **Rekap Bulanan Otomatis ke Email (PDF/CSV)** | Kirim ringkasan akhir bulan + lampiran CSV ke Gmail otomatis setiap tanggal 1 (blueprint lengkap di [EMAIL-AUTOMATION-PLAN.md](EMAIL-AUTOMATION-PLAN.md)). |

---

### C. Untuk **UMKM / Bisnis Rumahan (seperti Elsava Picks)**
Masalah utama UMKM: uang pribadi & usaha tercampur, omzet terlihat ramai tapi kas kosong karena lupa hitung HPP / biaya iklan / biaya admin marketplace (Shopee/Tokopedia/TikTok), dan butuh laporan rapi untuk pengajuan modal atau pajak UMKM (PPh Final 0,5%).

| Prioritas | Menu yang Direkomendasikan | Nilai Nyata Sehari-hari |
|---|---|---|
| **P1 (Wajib)** | **Laporan Laba Rugi PDF Siap Cetak / Kirim** | Ekspor halaman Ringkasan Usaha (`/usaha/[id]`) menjadi **PDF profesional 1 halaman** (kop usaha, Omzet, HPP, Laba Kotor, Biaya Operasional, Laba Bersih, Margin %, Arus Kas) — siap kirim ke partner/bank. |
| **P1 (Wajib)** | **Kalkulator & Estimasi Pajak UMKM (PPh Final 0,5%)** | Hitung otomatis 0,5% × Omzet bulanan (dengan penanda batas bebas pajak Rp500jt/tahun bagi WP Orang Pribadi sesuai PP 55/2022) langsung dari omzet tercatat di buku Usaha. |
| **P2 (Sangat Berguna)** | **Pelacakan Channel Penjualan & Biaya Marketplace** | Tag sumber order (*Shopee, Tokopedia, TikTok Shop, WhatsApp, Offline*) dan potong otomatis biaya admin/iklan agar kelihatan channel mana yang marginnya paling sehat. |
| **P2 (Sangat Berguna)** | **Invoice Sederhana + Auto-Catat Piutang** | Buat nota/tagihan pelanggan (bisa kirim link/PDF ke WA); saat dibuat otomatis masuk ke **Piutang**, dan saat pelanggan transfer (atau di-scan lewat `/struk`) otomatis melunasi piutang & menambah saldo kas usaha. |
| **P3 (Bonus)** | **Multi-Staf dengan Role (`Owner / Admin / Finance / Viewer`)** | Admin toko hanya bisa mencatat transaksi harian & upload struk tanpa bisa menghapus buku atau melihat saldo rekening pribadi owner (infrastruktur role sudah siap di `src/server/access.ts`). |

---

## 3. Rekomendasi Urutan Eksekusi Paling Cerdas (Fase 3)

1. **Gelombang 1 (Dampak Harian Tertinggi untuk Keluarga & Karyawan):**
   - **Anggaran / Pos Amplop Bulanan (`/anggaran`)** + **Tagihan Rutin (`/tagihan`)** + **Custom Tanggal Gajian (mis. tgl 25)**.
2. **Gelombang 2 (Tabungan & Kolaborasi Pasangan):**
   - **Goals / Target Tabungan (`/goals`)** + **Buku Bersama Suami-Istri (Undangan Anggota)**.
3. **Gelombang 3 (Naik Kelas UMKM):**
   - **Ekspor PDF Laporan Laba Rugi Usaha** + **Estimasi PPh Final 0,5% UMKM** + **Invoice Cepat terhubung Piutang**.
