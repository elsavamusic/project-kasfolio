# Kasfolio — Blueprint Aplikasi Pencatatan Keuangan Pribadi + Usaha

> **Status:** Rancangan konkret, versi 2 (belum ada coding).
> **Tanggal:** 3 Desember 2026
> **Sudah disetujui:** nama **Kasfolio**; MVP = catat manual + **impor Excel/CSV** (tanpa AI/OCR); semua rekomendasi di bagian 13 dipakai.
> **Konsep desain & logo:** lihat halaman desain Kasfolio (artifact terpisah).
> **Cara baca diagram:** buka file ini di VS Code, tekan **Ctrl + Shift + V**. Kalau diagram Mermaid belum tampil, pasang ekstensi "Markdown Preview Mermaid Support".

---

## Daftar Isi

0. [Ringkasan Singkat](#0-ringkasan-singkat)
1. [Nama Produk dan Hasil Cek Ketersediaan](#1-nama-produk-dan-hasil-cek-ketersediaan)
2. [Belajar Dasar Dulu: Sulit atau Tidak? Perlu AI atau Tidak? Apa Itu Sistem Bulk? + Rancangan Impor Excel (2.4)](#2-belajar-dasar-dulu)
3. [Rekomendasi Tech Stack untuk Pemula](#3-rekomendasi-tech-stack-untuk-pemula)
4. [A. Product Requirement Document (PRD)](#a-product-requirement-document-prd)
5. [B. Information Architecture](#b-information-architecture)
6. [C. UI/UX Blueprint](#c-uiux-blueprint)
7. [D. User Flow](#d-user-flow)
8. [E. Database Design](#e-database-design)
9. [F. Business Rules](#f-business-rules)
10. [G. Edge Case dan Validasi](#g-edge-case-dan-validasi)
11. [H. Development Roadmap](#h-development-roadmap)
12. [I. Acceptance Criteria](#i-acceptance-criteria)
13. [Hal yang Masih Perlu Kamu Putuskan](#13-hal-yang-masih-perlu-kamu-putuskan)
14. [Kamus Istilah](#14-kamus-istilah)

---

## 0. Ringkasan Singkat

**Kasfolio** adalah aplikasi web (bisa dibuka di HP dan laptop) untuk mencatat uang pribadi dan uang usaha dalam satu akun, tapi **tetap terpisah secara pembukuan**.

Ide intinya ada 3:

1. **Workspace** = "buku" keuangan. Setiap user otomatis punya 1 workspace **Pribadi**. User bisa menambah workspace **Usaha** (misal "Warung Kopi", "Toko Online").
2. **Wallet** = tempat uang berada. Bebas namanya: "BCA", "Mandiri", "Jago", "Cash Laci", "GoPay", "Celengan". **Tidak terikat bank tertentu.** Setiap wallet milik satu workspace.
3. **Ledger (buku besar transaksi)** = semua perubahan saldo dicatat sebagai baris transaksi. Saldo **dihitung dari transaksi**, bukan diketik manual. Ini yang membuat angka selalu bisa dicek ulang.

| Pertanyaan | Jawaban singkat |
|---|---|
| Sulit dibangun? | **Versi dasar (Fase 1): sedang**, realistis untuk pemula yang serius belajar. Fitur lengkap (4 fase): butuh beberapa bulan. |
| Perlu AI? | **Tidak untuk mulai.** Semua fitur inti jalan tanpa AI. AI (baca struk, tanya-jawab) jadi modul Fase 4. |
| Sistem bulk? | **Impor Excel/CSV** untuk memasukkan banyak transaksi sekaligus (misal mutasi rekening), kategori dicocokkan otomatis dengan aturan kata kunci. **Masuk MVP (Fase 1)**, dengan fitur "batalkan impor". |
| Integrasi bank otomatis? | **Tidak.** Semua saldo dicatat manual atau lewat impor file. Integrasi bank sungguhan itu proyek terpisah yang jauh lebih rumit. |

---

## 1. Nama Produk dan Hasil Cek Ketersediaan

### Cara cek yang dipakai (3 Desember 2026)

- **Domain .com** — dicek langsung ke database resmi registry .com (Verisign RDAP).
- **Domain .id dan .co.id** — dicek ke database resmi PANDI (pengelola domain Indonesia).
- **Pencarian web** — mencari nama tersebut sebagai aplikasi atau merek.
- **Merek dagang** — dicek di PDKI (database merek resmi DJKI) untuk 3 nama teratas.

Sebagai kontrol, `google.com`, `google.id`, dan merek "Finku" juga dicek dan hasilnya benar "terdaftar", jadi metode ceknya bekerja.

> **Catatan jujur:** "Tersedia" artinya **belum didaftarkan saat dicek**, bukan jaminan selamanya. Domain bisa dibeli orang lain kapan saja. Pencarian merek di PDKI juga hanya pencarian nama persis, bukan pemeriksaan hukum resmi.

### Hasil

| # | Nama | Arti / kesan | .com | .id | .co.id | Pencarian web | Merek PDKI |
|---|---|---|---|---|---|---|---|
| 1 | **Kasfolio** ⭐ | "Kas" + "portfolio": semua kas kamu dalam satu tempat | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ditemukan aplikasi/merek bernama ini | Tidak ada data |
| 2 | **Pisahin** | "Pisahkan" uang pribadi dan usaha. Santai, gampang diingat | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ditemukan aplikasi bernama ini | Tidak ada data |
| 3 | **Dompetrio** | "Dompet" + nada ceria. Fokus multi-wallet | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ditemukan | Tidak ada data |
| 4 | **Duakantong** | "Dua kantong": pribadi dan usaha | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ada aplikasi bernama ini, tapi istilah "kantong" sudah umum dipakai bank digital | Tidak dicek |
| 5 | **Celengo** | "Celengan" + go. Terasa ramah | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ditemukan | Tidak dicek |
| 6 | **Dualkas** | Dua kas: pribadi + usaha | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | Tidak ditemukan | Tidak dicek |
| 7 | **Pundiku** | "Pundi" = tempat menyimpan uang | ✅ Tersedia | ✅ Tersedia | ✅ Tersedia | ⚠️ Ada aplikasi "Pundi Uang Kita" dan "Adapundi" (pinjol). Rawan tertukar | Tidak dicek |
| 8 | Kasnara | Terdengar seperti nama brand | ✅ Tersedia | ❌ Terdaftar | ✅ Tersedia | Tidak ditemukan | Tidak dicek |

Nama yang dicek dan **sudah terpakai** (domain .com sudah terdaftar): Saldora, Dompetra, Kaspora (juga mirip "KasPro", e-wallet yang sudah ada), Rapikas, Duitrapi, Catatin, Dompetin, Saldoku, Kasku, Strukin, Rekapin, Kantongku, Cuanflow, Duitflow.

### Rekomendasi: **Kasfolio** — ✅ disetujui 3 Desember 2026

Alasannya:
- **Ketiga domain utama (.com, .id, .co.id) masih kosong** saat dicek, dan tidak ada aplikasi atau merek dengan nama yang sama.
- Cocok untuk **pribadi dan usaha** sekaligus. "Pisahin" lebih lucu, tapi terlalu fokus ke "memisahkan" dan kata umum seperti itu lebih sulit didaftarkan sebagai merek.
- Mudah dieja, 3 suku kata (Kas-fo-li-o), tidak terikat bank mana pun.
- Tidak mirip Finku, jadi aman dari kesan meniru.

**Langkah berikutnya kalau setuju:** beli `kasfolio.com` dan `kasfolio.id` secepatnya (murah, sekitar ratusan ribu per tahun), lalu pertimbangkan daftar merek di DJKI kelas 9 (software) dan 36 (jasa keuangan) atau 42 (layanan software).

Sumber pencarian web yang dipakai antara lain: [Daftar aplikasi pencatat keuangan Dealls](https://dealls.com/pengembangan-karir/aplikasi-pencatat-keuangan), [Saldomu di App Store](https://apps.apple.com/za/app/saldomu/id1448839874), [KasPro](https://kaspro.id/), [Pundi Uang Kita](https://apps.apple.com/us/app/id1473248285), [Finku di App Store](https://apps.apple.com/id/app/finku-budget-money-manager/id1587320325), [PDKI DJKI](https://pdki-indonesia.dgip.go.id/).

---

## 2. Belajar Dasar Dulu

### 2.1 Seberapa sulit membangun ini?

Bayangkan aplikasi ini seperti rumah. Ada bagian yang mudah (cat tembok) dan ada bagian yang wajib benar dari awal (pondasi).

| Bagian | Tingkat kesulitan | Penjelasan sederhana |
|---|---|---|
| Halaman login, daftar, lupa password | 🟢 Mudah | Pakai layanan auth siap pakai (Supabase Auth), tidak perlu bikin dari nol |
| Tambah/edit wallet dan kategori | 🟢 Mudah | Form biasa: isi, simpan, tampilkan daftar |
| Catat transaksi pemasukan/pengeluaran | 🟢 Mudah | Form + daftar + filter |
| **Hitung saldo yang selalu benar** | 🟡 Sedang | Ini **pondasi**. Harus dirancang benar dari awal (lihat Business Rules) |
| Transfer antar-wallet tanpa hitung ganda | 🟡 Sedang | Butuh 2 baris transaksi yang terkunci satu sama lain |
| Dashboard + grafik | 🟡 Sedang | Banyak query penjumlahan, tapi polanya berulang |
| Laporan laba rugi usaha | 🟡 Sedang | Butuh kategori yang dikelompokkan dengan benar (omzet, HPP, biaya) |
| Hutang piutang | 🟡 Sedang | Pelacakan sisa tagihan + pembayaran cicilan |
| Multi-user dengan role (Owner/Admin/Finance/Viewer) | 🟠 Agak sulit | Harus aman: user A tidak boleh pernah melihat data user B |
| Impor Excel/CSV massal (masuk MVP) | 🟠 Agak sulit | Validasi data, deteksi duplikat, batalkan impor |
| Baca struk otomatis (AI/OCR) | 🔴 Sulit | Butuh layanan AI berbayar + koreksi manual, hasil tidak selalu akurat |
| Integrasi bank otomatis | ⛔ Tidak direkomendasikan | Butuh kerja sama/lisensi pihak ketiga, biaya, dan keamanan tinggi |

**Perkiraan waktu (pemula, part-time ~10–15 jam/minggu, dibantu AI untuk coding):**
- Fase 1 (inti + impor Excel/CSV): sekitar **8–12 minggu**
- Fase 2 (usaha): sekitar **4–6 minggu**
- Fase 3 (laporan + perencanaan): sekitar **4–6 minggu**
- Fase 4 (AI): sekitar **4–8 minggu**

Ini perkiraan kasar, bukan janji. Yang paling menentukan adalah apakah pondasi database (bagian E) dibuat benar sejak awal.

### 2.2 Apakah perlu AI?

**Jawaban singkat: tidak, untuk menjalankan aplikasinya.**

Aplikasi keuangan itu pada dasarnya **matematika sederhana yang harus akurat**: tambah, kurang, jumlahkan per kategori. Komputer biasa sudah sangat jago soal ini, tanpa AI. Malah, untuk menghitung saldo **jangan** pakai AI, karena AI bisa salah hitung atau mengarang angka.

AI berguna untuk **mempermudah input**, bukan untuk menghitung:

| Fitur AI | Apa yang dilakukan | Wajib? | Fase |
|---|---|---|---|
| **Baca struk (OCR)** | Foto struk → AI membaca toko, tanggal, total → isi form otomatis → **user cek dan konfirmasi** | Tidak | 4 |
| **Catat pakai kalimat** | Ketik "makan siang 25rb pakai gopay" → AI jadi draft transaksi → user konfirmasi | Tidak | 4 |
| **Tanya-jawab keuangan** | "Pengeluaran makan bulan ini berapa?" → sistem query database → AI hanya merangkai jawaban dari angka hasil query | Tidak | 4 |
| **Saran kategori** | Deskripsi "Indomaret" → otomatis sarankan kategori "Belanja" | Tidak | Bisa tanpa AI dulu (aturan sederhana) |

**Aturan emas AI di aplikasi ini:**
1. AI **tidak pernah** menyimpan transaksi langsung. Selalu jadi **draft** yang harus dikonfirmasi user.
2. AI **tidak pernah** menghitung saldo. Angka selalu datang dari database.
3. Kalau data tidak ada, AI wajib bilang "data tidak tersedia", bukan menebak.

**Soal biaya:** layanan AI seperti Claude (Anthropic), Google Vision, atau OpenAI ditarik biaya per pemakaian. Untuk baca struk, biayanya kecil per struk, tapi kalau penggunanya ribuan, total biaya bisa besar. Karena itu fitur ini cocok dijadikan **fitur premium** atau dibatasi kuota per bulan.

#### Bagaimana fitur upload struk bekerja (gambaran sederhana)

```mermaid
flowchart LR
    A["User foto struk"] --> B["Gambar disimpan di storage"]
    B --> C["Kirim gambar ke layanan AI"]
    C --> D["AI kembalikan data: toko, tanggal, total, item"]
    D --> E["Sistem isi form transaksi sebagai DRAFT"]
    E --> F{"User cek: sudah benar?"}
    F -- "Ya" --> G["Simpan transaksi + lampirkan foto struk"]
    F -- "Tidak" --> H["User perbaiki manual"] --> G
```

**Sebelum ada AI (Fase 1):** user tetap bisa upload foto struk sebagai **bukti transaksi** (lampiran), hanya saja form diisi manual. Jadi ketika AI ditambahkan nanti, struktur datanya sudah siap.

### 2.3 Apa itu sistem bulk (impor massal)?

**Bulk** artinya memasukkan **banyak data sekaligus**, bukan satu-satu.

Contoh kasus: kamu punya 200 transaksi dari mutasi rekening bulan lalu. Mengetik satu per satu itu melelahkan. Dengan impor bulk, kamu cukup upload satu file.

#### Apa itu CSV?

CSV adalah file tabel paling sederhana. Bisa dibuat dari Excel atau Google Sheets (menu *File → Download → CSV*). Isinya seperti ini:

```csv
tanggal,deskripsi,nominal,jenis,kategori
2026-11-01,Gaji November,8000000,income,Gaji
2026-11-02,Makan siang,25000,expense,Makanan
2026-11-03,Bensin,50000,expense,Transportasi
```

Setiap baris = satu transaksi. Setiap kolom dipisah koma.

#### Alur impor yang aman (5 langkah)

```mermaid
flowchart TD
    A["1. Upload file CSV/Excel"] --> B["2. Cocokkan kolom<br/>kolom 'Tgl' di file = tanggal di aplikasi"]
    B --> C["3. Pratinjau + validasi<br/>tandai baris yang salah dan yang mirip duplikat"]
    C --> D{"Ada baris error?"}
    D -- "Ya" --> E["Perbaiki di layar atau lewati baris itu"] --> C
    D -- "Tidak" --> F["4. Konfirmasi: simpan semua sekaligus"]
    F --> G["5. Semua transaksi diberi 'ID Impor'<br/>bisa dibatalkan sekaligus jika salah"]
```

Kenapa harus seperti ini:
- **Pratinjau** supaya user melihat dulu sebelum data masuk.
- **Deteksi duplikat** (tanggal + nominal + deskripsi sama) supaya transaksi tidak tercatat dua kali.
- **Simpan sekaligus (atomik)**: kalau satu baris gagal di tengah, semua dibatalkan. Tidak ada impor "setengah jadi".
- **Batalkan impor** supaya kesalahan besar bisa dibereskan dengan satu klik.

Selain impor, sistem bulk juga mencakup:
- **Ekspor** transaksi ke CSV/Excel (untuk backup atau dibawa ke akuntan).
- **Aksi massal**: pilih banyak transaksi → ubah kategori sekaligus / hapus sekaligus.

> **Penting:** impor file mutasi bank ≠ integrasi bank. Impor artinya **user sendiri** yang download file dari internet banking lalu upload ke Kasfolio. Aplikasi tidak pernah login ke bank.

### 2.4 Rancangan konkret impor Excel/CSV (masuk MVP)

**Keputusan:** impor massal dikerjakan **tanpa AI**. User cukup upload file Excel (`.xlsx`) atau CSV. Kategori dan jenis (pemasukan/pengeluaran) dicocokkan otomatis oleh **aturan kata kunci**, lalu user bisa mengoreksi di layar pratinjau. Tidak ada biaya AI sama sekali.

#### A. Template resmi Kasfolio

Di halaman Impor ada tombol **"Download template Excel"**. Kolomnya:

| Kolom | Wajib? | Contoh | Keterangan |
|---|---|---|---|
| `tanggal` | ✅ | 2026-11-02 atau 02/11/2026 | Format Indonesia (hari/bulan/tahun) dan ISO diterima |
| `deskripsi` | ✅ | Makan siang warteg | Dipakai untuk mencocokkan kategori |
| `nominal` | ✅ | 25000 atau Rp25.000 | Titik, koma, dan "Rp" dibersihkan otomatis |
| `jenis` | Opsional | pengeluaran | `pemasukan` / `pengeluaran`. Kalau kosong, ditebak dari aturan kategori |
| `kategori` | Opsional | Makanan | Kalau kosong atau tidak dikenal, dicocokkan dengan aturan kata kunci |
| `subkategori` | Opsional | Kopi | |
| `catatan` | Opsional | Rapat dengan klien | |
| `tag` | Opsional | kantor, reimburse | Pisah dengan koma |

Template berisi 3 baris contoh dan sheet kedua "Daftar Kategori" berisi kategori milik workspace user, supaya user bisa memilih nama yang tepat.

#### B. Tiga bentuk file yang dikenali

1. **Template Kasfolio** — langsung terbaca tanpa pemetaan.
2. **Mutasi rekening bank** — biasanya punya kolom *Debit* dan *Kredit* terpisah, atau satu kolom nominal dengan tanda `DB`/`CR`. Sistem mengubahnya: Debit/DB = pengeluaran, Kredit/CR = pemasukan.
3. **File bebas buatan user** — user memetakan kolom sendiri lewat dropdown ("kolom *Tgl* = tanggal", "kolom *Keterangan* = deskripsi"). Pemetaan ini bisa **disimpan sebagai preset** (misal "Mutasi BCA saya") untuk dipakai lagi bulan depan.

#### C. Alur layar (4 langkah)

```mermaid
flowchart TD
    A["Langkah 1: Pilih wallet tujuan<br/>contoh: BCA Pribadi"] --> B["Wallet menentukan workspace<br/>Pribadi atau Usaha, dan daftar kategorinya"]
    B --> C["Langkah 2: Upload file .xlsx / .csv<br/>maks 5 MB, 5.000 baris"]
    C --> D{"Template Kasfolio<br/>atau preset tersimpan?"}
    D -- "Ya" --> F["Langkah 3: Pratinjau"]
    D -- "Tidak" --> E["Petakan kolom lewat dropdown<br/>opsi: simpan sebagai preset"]
    E --> F
    F --> G["Setiap baris diberi status:<br/>Siap / Perlu dicek / Duplikat / Error"]
    G --> H["User koreksi kategori atau jenis langsung di tabel<br/>atau pilih banyak baris lalu ubah sekaligus"]
    H --> I{"Masih ada Error?"}
    I -- "Ya" --> J["Perbaiki atau centang 'Lewati baris ini'"] --> G
    I -- "Tidak" --> K["Langkah 4: Konfirmasi<br/>ringkasan: 120 baris, masuk Rp8,5jt, keluar Rp6,2jt"]
    K --> L["Simpan semua dalam satu transaksi database<br/>dengan ID impor yang sama"]
    L --> M["Koreksi kategori user disimpan jadi aturan baru<br/>untuk impor berikutnya"]
    M --> N["Halaman riwayat impor:<br/>tombol Batalkan impor"]
```

#### D. Cara kategori dicocokkan otomatis (tanpa AI)

Untuk setiap baris, sistem mencoba dari atas ke bawah dan berhenti di cara pertama yang berhasil:

1. **Kolom `kategori` di file** cocok dengan nama kategori di workspace (tidak peka huruf besar/kecil) → pakai itu.
2. **Aturan kata kunci milik user** (tabel `category_rules`) — contoh: deskripsi mengandung "grab" → Transportasi.
3. **Aturan kata kunci bawaan** Kasfolio — contoh di bawah.
4. **Tidak ada yang cocok** → kategori "Belum dikategorikan" dan status baris "Perlu dicek".

Contoh aturan bawaan (bisa diubah user di menu Kategori → Aturan otomatis):

| Kata kunci di deskripsi | Kategori Pribadi | Kategori Usaha |
|---|---|---|
| gaji, payroll | Gaji (pemasukan) | Gaji (pengeluaran, Biaya Operasional) |
| grab, gojek, ojol, bensin, pertamina, tol, parkir | Transportasi | Pengiriman / Operasional |
| indomaret, alfamart, superindo | Belanja | Bahan baku |
| pln, listrik, pdam, indihome, pulsa, token | Tagihan | Operasional |
| shopee, tokopedia, tiktok shop (uang masuk) | — | Penjualan (Omzet) |
| biaya adm, admin fee, biaya transfer | Biaya Admin | Biaya Admin |
| pajak, pph, ppn | Pajak | Pajak |

**Jenis (pemasukan/pengeluaran)** ditentukan dengan urutan: kolom `jenis` → kolom Debit/Kredit atau tanda DB/CR → tanda minus pada nominal → jenis dari kategori yang cocok → kalau masih tidak jelas, "Perlu dicek".

**Belajar dari koreksi:** kalau user mengubah kategori baris "KOPI KENANGAN" menjadi "Makanan", sistem menawarkan: *"Selalu kategorikan 'kopi kenangan' sebagai Makanan?"* → jika ya, dibuat aturan baru. Lama-lama impor makin sedikit yang perlu dicek.

#### E. Deteksi duplikat

Baris dianggap **kemungkinan duplikat** jika di wallet yang sama sudah ada transaksi dengan **tanggal sama, nominal sama, dan deskripsi mirip**, atau baris yang sama muncul dua kali dalam file. Default: tidak diimpor, tapi user bisa mencentang untuk tetap mengimpor.

#### F. Transfer di file impor

Baris seperti "TRSF KE REKENING USAHA" tidak otomatis dianggap transfer (berisiko salah). Di pratinjau, user bisa mengubah jenis baris menjadi **Transfer** lalu memilih wallet pasangan. Sistem akan membuat kaki transfer di wallet tujuan, dan saat wallet tujuan diimpor nanti, baris pasangannya otomatis ditandai duplikat.

#### G. Bagaimana dengan "pakai AI gratisan"?

Aplikasi **tidak bergantung** pada AI. Tapi user yang mau boleh memakai chatbot AI gratis mana pun di luar Kasfolio untuk merapikan data (misal mengetik ulang foto struk atau PDF mutasi menjadi tabel), lalu hasilnya disimpan sebagai Excel sesuai template dan diimpor. Di halaman Impor cukup disediakan contoh kalimat perintah (*prompt*) yang bisa disalin, misalnya: *"Ubah data ini menjadi tabel dengan kolom tanggal, deskripsi, nominal, jenis (pemasukan/pengeluaran), kategori."* Kasfolio tetap memvalidasi semua baris seperti file biasa, jadi kesalahan AI tidak lolos begitu saja.

Ini gratis untuk kamu sebagai pemilik aplikasi, karena biaya AI ditanggung oleh layanan chatbot yang dipakai user sendiri. Fitur scan struk bawaan tetap di Fase 4 sebagai fitur premium.

---

## 3. Rekomendasi Tech Stack untuk Pemula

"Tech stack" = kumpulan alat/teknologi yang dipakai membangun aplikasi.

### Pilihan utama (direkomendasikan)

| Lapisan | Pilihan | Kenapa cocok untuk pemula |
|---|---|---|
| **Tampilan + server (frontend & backend)** | **Next.js** (React) + **TypeScript** | Satu project untuk tampilan dan logika server. Dokumentasi dan tutorial sangat banyak |
| **Styling** | **Tailwind CSS** + **shadcn/ui** | Komponen siap pakai (tombol, form, tabel, dialog) yang rapi dan mobile-first |
| **Database** | **PostgreSQL** lewat **Supabase** | Database relasional yang kuat untuk data keuangan. Supabase memberi dashboard yang ramah pemula |
| **Login & keamanan** | **Supabase Auth** + **Row Level Security (RLS)** | Login, daftar, reset password sudah jadi. RLS = aturan di database yang menjamin user hanya bisa melihat datanya sendiri |
| **Simpan file struk** | **Supabase Storage** | Upload foto/struk, dengan aturan akses per user |
| **Grafik** | **Recharts** | Grafik batang, garis, donat untuk React |
| **Validasi form** | **Zod** + React Hook Form | Mencegah input salah (nominal kosong, tanggal aneh) |
| **Hosting** | **Vercel** (aplikasi) + Supabase (database) | Ada paket gratis untuk mulai, deploy cukup dari GitHub |
| **Bisa diinstal di HP** | **PWA** (Progressive Web App) | Web bisa "Add to Home Screen" dan terasa seperti aplikasi, tanpa perlu Play Store |
| **AI (Fase 4)** | Claude API (vision) atau Google Cloud Vision | Membaca struk dan merangkai jawaban |

### Alternatif kalau kamu sudah terbiasa PHP

**Laravel + MySQL/PostgreSQL + Livewire/Inertia.** Sama bagusnya untuk aplikasi seperti ini. Pilih yang bahasanya paling kamu kuasai. Untuk pemula total, Next.js + Supabase biasanya lebih cepat jalan karena login dan database sudah disediakan.

### Arsitektur sederhana

```mermaid
flowchart LR
    U["HP / Laptop<br/>Browser atau PWA"] --> N["Next.js<br/>halaman + API"]
    N --> DB[("PostgreSQL<br/>Supabase")]
    N --> S["Storage<br/>foto struk"]
    N --> A["Auth<br/>login"]
    N -. "Fase 4" .-> AI["Layanan AI<br/>baca struk, tanya-jawab"]
```

Prinsip arsitektur jangka panjang:
- **Satu database relasional** (PostgreSQL). Data keuangan butuh relasi dan transaksi atomik, jangan pakai database NoSQL untuk ini.
- **Logika perhitungan di server**, bukan di HP/browser. Browser hanya menampilkan.
- **Monolit dulu** (satu aplikasi). Tidak perlu microservices. Bisa dipecah nanti kalau benar-benar besar.
- **Uang disimpan sebagai bilangan bulat** (rupiah tanpa koma, tipe `BIGINT`), **jangan** `float`, karena float bisa membuat 0,1 + 0,2 ≠ 0,3.

---

## A. Product Requirement Document (PRD)

### A.1 Latar belakang

Banyak pemilik UMKM mencampur uang pribadi dan uang usaha. Akibatnya mereka tidak tahu usahanya untung atau rugi. Aplikasi pencatat yang ada biasanya fokus ke salah satu: pribadi saja, atau pembukuan usaha yang terlalu rumit.

### A.2 Tujuan produk

1. Mencatat pemasukan dan pengeluaran dengan cepat dari HP.
2. Memisahkan keuangan pribadi dan usaha **secara pembukuan**, walau dilihat di satu dashboard.
3. Mendukung banyak wallet (bank apa pun, cash, e-wallet) yang bisa dinamai bebas.
4. Memberi laporan otomatis: arus kas, kategori terbesar, laba rugi usaha.
5. Siap dikembangkan ke AI tanpa membongkar database.

### A.3 Target pengguna (persona)

| Persona | Contoh | Kebutuhan utama |
|---|---|---|
| **Karyawan / individu** | Rina, 27 th, punya BCA, Jago, GoPay, cash | Tahu uangnya habis ke mana, total saldo semua rekening |
| **Pemilik UMKM solo** | Budi, 35 th, jualan kopi + kerja kantoran | Pisahkan uang warung dan uang pribadi, tahu warungnya untung berapa |
| **UMKM dengan tim kecil** | Sari, pemilik toko online, punya 1 admin keuangan | Admin bisa catat transaksi toko, tapi tidak bisa lihat keuangan pribadi Sari |

### A.4 Fitur (ringkas per modul)

| Modul | Fitur | Fase |
|---|---|---|
| Akun | Daftar, login, logout, reset password, profil | 1 |
| Workspace | Workspace Pribadi otomatis, tambah workspace Usaha | 1 |
| Wallet | Tambah, edit, arsip, urutkan, warna/ikon, saldo awal | 1 |
| Transaksi | Income, expense, transfer, refund, adjustment; lampiran bukti; tag; cari & filter | 1 |
| Kategori | Kategori default + custom, subkategori, warna/ikon, scope pribadi/usaha | 1 |
| Dashboard | Total saldo, pribadi vs usaha, arus kas bulan ini, transaksi terakhir, filter | 1 (dasar), 3 (lengkap) |
| Usaha | Omzet, HPP, biaya operasional, laba rugi, setoran modal, prive, hutang piutang | 2 |
| Tim | Undang anggota, role Owner/Admin/Finance/Viewer | 2 |
| Laporan | Laporan arus kas, laba rugi, kategori, perbandingan bulan, ekspor | 3 |
| Bulk | Impor Excel/CSV + aturan kategori otomatis + batalkan impor | 1 |
| Bulk lanjutan | Preset pemetaan kolom, aksi massal, ekspor | 3 |
| Perencanaan | Budget per kategori, transaksi berulang, target tabungan | 3 |
| AI | Baca struk, input kalimat, tanya-jawab, insight | 4 |
| Audit | Log aktivitas penting, riwayat transaksi terhapus | 1 (pencatatan), 2 (tampilan) |

### A.5 User journey utama

1. **Hari pertama:** Daftar → workspace Pribadi otomatis dibuat → wizard "Tambah wallet pertamamu" (misal BCA saldo Rp5.000.000, Cash Rp300.000) → dashboard langsung menampilkan total Rp5.300.000.
2. **Harian:** Buka aplikasi → tombol **+** besar → pilih Pengeluaran → isi Rp25.000, kategori Makanan, wallet Cash → simpan. Selesai dalam < 10 detik.
3. **Pemilik usaha:** Tambah workspace "Warung Kopi" → buat wallet "Kas Warung" dan "Rekening Usaha" → catat penjualan harian → akhir bulan buka **Laporan Laba Rugi**.
4. **Setor modal:** Transfer dari "BCA Pribadi" ke "Rekening Usaha" → pilih jenis "Setoran Modal" → saldo pribadi turun, saldo usaha naik, **tidak** dihitung sebagai omzet.

### A.6 Batasan sistem (yang TIDAK dilakukan)

- ❌ Tidak terhubung otomatis ke bank/e-wallet. Semua saldo dicatat manual atau impor file.
- ❌ Tidak memindahkan uang sungguhan. Transfer di aplikasi hanya **pencatatan**.
- ❌ Bukan software akuntansi lengkap (tidak ada jurnal debit-kredit yang terlihat user, neraca formal, atau pelaporan pajak resmi).
- ❌ AI tidak menjadi syarat. Aplikasi 100% berfungsi tanpa AI.
- ✅ Satu mata uang (Rupiah) untuk MVP. Multi-mata-uang bisa ditambah nanti (kolom sudah disiapkan).
- ✅ Zona waktu default **Asia/Jakarta (WIB)**, bisa diubah di pengaturan.

### A.7 Ukuran sukses (metrik)

- User bisa mencatat transaksi pertama dalam < 2 menit setelah daftar.
- Saldo wallet di aplikasi = saldo hasil penjumlahan ledger **100%** (dicek otomatis setiap hari).
- 0 kasus data user bocor ke user lain.

---

## B. Information Architecture

### B.1 Struktur menu

Navigasi bawah di HP (5 tab), sidebar di laptop.

```mermaid
flowchart TD
    APP["Kasfolio"] --> H["🏠 Beranda / Dashboard"]
    APP --> T["📄 Transaksi"]
    APP --> PLUS["➕ Tambah (tombol tengah)"]
    APP --> R["📊 Laporan"]
    APP --> M["☰ Menu"]

    H --> H1["Ringkasan saldo"]
    H --> H2["Arus kas bulan ini"]
    H --> H3["Grafik + kategori terbesar"]
    H --> H4["Transaksi terakhir"]
    H --> H5["Notifikasi kondisi keuangan"]

    T --> T1["Daftar + cari + filter"]
    T --> T2["Detail transaksi"]
    T --> T3["Aksi massal"]

    PLUS --> P1["Pengeluaran"]
    PLUS --> P2["Pemasukan"]
    PLUS --> P3["Transfer"]
    PLUS --> P4["Scan struk (Fase 4)"]

    R --> R1["Arus kas"]
    R --> R2["Per kategori"]
    R --> R3["Laba rugi usaha"]
    R --> R4["Perbandingan bulan"]
    R --> R5["Ekspor"]

    M --> M1["Wallet"]
    M --> M2["Kategori"]
    M --> M3["Usaha: omzet, hutang piutang, tim"]
    M --> M4["Budget, berulang, target"]
    M --> M5["Impor data"]
    M --> M6["Profil & pengaturan"]
    M --> M7["Log aktivitas"]
```

### B.2 Pemilih workspace (konteks global)

Di bagian atas setiap halaman ada **pemilih konteks**:

```
[ Semua ▾ ]   →  Semua Workspace | Pribadi | Warung Kopi | Toko Online
```

- **Semua** = tampilan gabungan (konsolidasi). Hanya untuk **melihat**. Transfer antar-workspace milik user yang sama tidak dihitung sebagai pemasukan/pengeluaran.
- Memilih satu workspace = semua halaman (transaksi, laporan, kategori) otomatis tersaring ke workspace itu.
- Anggota tim hanya melihat workspace usaha tempat ia diundang.

### B.3 Daftar halaman (sitemap)

| Halaman | URL contoh | Fase |
|---|---|---|
| Login / Daftar / Lupa password | `/login`, `/daftar`, `/lupa-password` | 1 |
| Onboarding | `/mulai` | 1 |
| Dashboard | `/` | 1 |
| Daftar transaksi | `/transaksi` | 1 |
| Form transaksi | `/transaksi/baru`, `/transaksi/[id]` | 1 |
| Wallet | `/wallet`, `/wallet/[id]` | 1 |
| Kategori | `/kategori` | 1 |
| Usaha | `/usaha/[workspace]` | 2 |
| Hutang piutang | `/usaha/[workspace]/hutang-piutang` | 2 |
| Tim & role | `/usaha/[workspace]/tim` | 2 |
| Laporan | `/laporan/...` | 3 |
| Impor | `/impor`, `/impor/riwayat` | 1 |
| Budget / Berulang / Target | `/budget`, `/berulang`, `/target` | 3 |
| Asisten AI | `/asisten` | 4 |
| Pengaturan | `/pengaturan` | 1 |
| Log aktivitas | `/log` | 2 |

---

## C. UI/UX Blueprint

### C.1 Prinsip desain

- **Mobile-first**: dirancang untuk layar 360–430 px dulu, lalu dilebarkan untuk laptop.
- **Satu aksi utama per layar.** Tombol **+** selalu terlihat.
- **Angka besar dan jelas.** Format `Rp1.250.000`, pemisah titik ribuan, tanpa desimal.
- **Warna punya arti:**
  - 🔵 Biru `#2563EB` — warna utama, tombol, link
  - 🟢 Hijau `#16A34A` — pemasukan, kondisi baik
  - 🔴 Merah `#DC2626` — pengeluaran, peringatan
  - ⚪ Abu netral `#64748B` — teks pendukung, transfer
- Transfer ditampilkan **abu-abu dengan ikon panah ⇄**, bukan hijau/merah, supaya jelas bukan pemasukan/pengeluaran.
- Mendukung **mode gelap**.
- Identitas visual sendiri (logo, ilustrasi, font). **Tidak menyalin** branding Finku.

### C.2 Login & Registrasi

```
┌─────────────────────────┐
│        [Logo]           │
│       Kasfolio          │
│  Semua kas, satu tempat │
│                         │
│  Email   [__________]   │
│  Password[__________]👁 │
│                         │
│  [      Masuk       ]   │
│  Lupa password?         │
│  ─────── atau ───────   │
│  [ Lanjut dengan Google]│
│  Belum punya akun? Daftar│
└─────────────────────────┘
```
- Daftar: nama, email, password (min. 8 karakter), centang syarat & ketentuan.
- Setelah daftar → verifikasi email → **Onboarding**: pilih "Pribadi saja" atau "Pribadi + Usaha" → tambah wallet pertama.

### C.3 Dashboard

```
┌─────────────────────────────┐
│ Hai, Budi 👋   [Semua ▾] 🔔 │
│ ┌─────────────────────────┐ │
│ │ Total Saldo             │ │
│ │ Rp 23.450.000      👁   │ │
│ │ Pribadi  Rp 8.200.000   │ │
│ │ Usaha    Rp15.250.000   │ │
│ └─────────────────────────┘ │
│ [Hari ini][Minggu][Bulan✓][⋯]│
│ ┌──────────┐ ┌──────────┐   │
│ │Masuk 🟢  │ │Keluar 🔴 │   │
│ │Rp12,5jt  │ │Rp 9,1jt  │   │
│ └──────────┘ └──────────┘   │
│ Net cash flow: +Rp3.400.000 │
│ [ grafik batang masuk/keluar]│
│ Kategori terbesar           │
│  🍜 Makanan   Rp2,1jt ████  │
│  📦 Bahan baku Rp1,8jt ███  │
│ Wallet                      │
│  BCA Pribadi  Rp6.000.000 > │
│  Kas Warung   Rp1.250.000 > │
│ Transaksi terakhir     Semua>│
│ Laba usaha bulan ini Rp2,3jt│
├─────────────────────────────┤
│ 🏠   📄    ➕    📊    ☰    │
└─────────────────────────────┘
```

Komponen dashboard dan sumber datanya:

| # | Komponen | Cara hitung singkat |
|---|---|---|
| 1 | Total seluruh saldo | Jumlah saldo semua wallet aktif yang terlihat |
| 2 | Saldo pribadi | Jumlah saldo wallet di workspace Pribadi |
| 3 | Saldo usaha | Jumlah saldo wallet di workspace Usaha |
| 4 | Pemasukan periode | Jumlah transaksi `income` (refund pengeluaran tidak dihitung di sini) |
| 5 | Pengeluaran periode | Jumlah `expense` dikurangi refund pengeluaran |
| 6 | Net cash flow | Pemasukan − pengeluaran (transfer & adjustment tidak ikut) |
| 7 | Grafik | Pemasukan vs pengeluaran per hari/minggu/bulan |
| 8 | Distribusi saldo | Donat persentase saldo per wallet |
| 9 | Kategori terbesar | 5 kategori pengeluaran tertinggi di periode |
| 10 | Transaksi terakhir | 5 transaksi terbaru |
| 11 | Ringkasan laba usaha | Laba bersih usaha periode ini (lihat Business Rules F.6) |
| 12 | Notifikasi | Contoh: "Pengeluaran makan sudah 90% dari budget", "Saldo Kas Warung negatif", "Piutang jatuh tempo besok" |

Filter: Semua / Pribadi / Usaha tertentu / wallet tertentu; Hari ini / Minggu ini / Bulan ini / Rentang tanggal.
Tombol mata 👁 untuk menyembunyikan angka (privasi saat di tempat umum).

### C.4 Wallet Management

- Daftar wallet dikelompokkan per workspace, dengan saldo berjalan.
- Form wallet: **nama** (bebas), **jenis** (Bank, Cash, E-wallet, Tabungan, Investasi, Kartu Kredit, Lainnya), **workspace**, **saldo awal + tanggal saldo awal**, **warna**, **ikon**, **catatan**, **masuk total saldo?** (ya/tidak).
- Detail wallet: saldo, grafik saldo, riwayat transaksi, tombol "Sesuaikan saldo" (adjustment).
- Aksi: edit, **arsipkan** (disembunyikan tapi riwayat tetap), urutkan (drag).
- Wallet yang sudah punya transaksi **tidak bisa dihapus**, hanya diarsipkan.

### C.5 Transaction Management

**Form tambah transaksi (bottom sheet di HP):**
```
[ Keluar | Masuk | Transfer ]
Rp [        25.000        ]   ← keypad angka besar
Kategori   [🍜 Makanan  ▾]
Wallet     [💵 Cash     ▾]
Tanggal    [Hari ini, 12:30]
Deskripsi  [Makan siang  ]
▸ Lainnya: subkategori, tag, catatan, 📎 lampiran
[        Simpan         ]
```
- Mode Transfer: Wallet asal → Wallet tujuan, biaya admin (opsional), dan jika beda workspace: **jenis transfer** (Transfer biasa / Setoran modal / Pinjaman pemilik / Prive).
- Refund: dibuat dari detail transaksi lama ("Catat refund"), supaya terhubung.

**Daftar transaksi:** dikelompokkan per tanggal dengan total harian, kolom cari, chip filter (wallet, kategori, jenis, periode, tag). Geser kiri untuk hapus (dengan konfirmasi), tahan lama untuk pilih banyak.

### C.6 Category Management

- Tab **Pengeluaran / Pemasukan**, dan filter **Pribadi / Usaha**.
- Tampilan pohon: kategori → subkategori.
- Form: nama, jenis (pemasukan/pengeluaran), workspace, induk (jika subkategori), warna, ikon, dan khusus usaha: **kelompok laporan** (Omzet, HPP, Biaya Operasional, Pajak, Pendapatan Lain, Beban Lain).
- Kategori yang sudah dipakai tidak bisa dihapus, hanya **diarsipkan** atau **digabung** ke kategori lain.

### C.7 Business Overview

```
Warung Kopi — November 2026
┌───────────────────────────┐
│ Omzet          Rp18.000.000│
│ − HPP          Rp 7.000.000│
│ = Laba kotor   Rp11.000.000│
│ − Biaya ops    Rp 6.500.000│
│ − Pajak        Rp   180.000│
│ = Laba bersih  Rp 4.320.000│
└───────────────────────────┘
Arus kas usaha: masuk / keluar / saldo akhir
Modal disetor bulan ini: Rp2.000.000 (bukan omzet)
Prive (ambil pribadi):   Rp1.500.000 (bukan biaya)
Piutang belum dibayar: Rp1.200.000 (3 pelanggan)
Hutang belum dibayar:  Rp  800.000 (1 supplier)
Omzet harian [grafik]
```

### C.8 Financial Reports

- **Arus kas**: saldo awal, total masuk, total keluar, saldo akhir per periode.
- **Per kategori**: donat + tabel, bisa klik untuk lihat transaksinya.
- **Laba rugi usaha**: format seperti C.7, bisa per bulan atau rentang.
- **Perbandingan**: bulan ini vs bulan lalu (naik/turun %).
- **Ekspor**: CSV, Excel, PDF.

### C.9 Profile & Settings

Profil (nama, foto, email), ganti password, zona waktu, format tanggal, mata uang default, mode gelap, notifikasi, kelola workspace, ekspor semua data, hapus akun (dengan konfirmasi berlapis).

### C.10 Impor Excel/CSV (MVP)

```
Impor transaksi            Langkah 3 dari 4
● Wallet ● File ● Pratinjau ○ Konfirmasi
Ke: BCA Pribadi · 124 baris
[Siap 98] [Perlu dicek 18] [Duplikat 6] [Error 2]
┌───────────────────────────────┐
│ 02 Nov  GRAB* A-1234   −32.000│
│ Transportasi ▾        ✓ Siap  │
│ 03 Nov  KOPI KENANGAN  −28.000│
│ Belum dikategorikan ▾  ! Cek  │
│ 05 Nov  GAJI NOV    +8.000.000│
│ Gaji ▾                ✓ Siap  │
└───────────────────────────────┘
[ Lanjut ke konfirmasi (122) ]
```
- Langkah: pilih wallet → upload / petakan kolom → pratinjau → konfirmasi.
- Chip status bisa diklik untuk menyaring baris.
- Dropdown kategori per baris; tahan lama untuk pilih banyak baris lalu ubah sekaligus.
- Setelah koreksi kategori, muncul tawaran "Selalu kategorikan 'kopi kenangan' sebagai Makanan?".
- Riwayat impor menampilkan setiap batch dengan tombol **Batalkan impor**.
- Mockup visualnya ada di halaman desain Kasfolio.

---

## D. User Flow

### D.1 Registrasi dan login

```mermaid
flowchart TD
    A["Buka Kasfolio"] --> B{"Sudah punya akun?"}
    B -- "Belum" --> C["Isi nama, email, password"]
    C --> D{"Data valid?"}
    D -- "Tidak" --> C
    D -- "Ya" --> E["Kirim email verifikasi"]
    E --> F["User klik link verifikasi"]
    F --> G["Sistem buat workspace Pribadi otomatis<br/>+ kategori default"]
    G --> H["Onboarding: tambah wallet pertama"]
    H --> I["Dashboard"]
    B -- "Sudah" --> J["Isi email + password"]
    J --> K{"Benar?"}
    K -- "Ya" --> I
    K -- "Tidak" --> L["Pesan error<br/>5x gagal = tunggu 15 menit"]
    L --> J
    J --> M["Lupa password?"]
    M --> N["Kirim link reset ke email"]
    N --> O["Buat password baru"] --> J
```

### D.2 Membuat wallet

```mermaid
flowchart TD
    A["Menu → Wallet → Tambah"] --> B["Isi nama bebas<br/>contoh: BCA, Jago, Cash Laci"]
    B --> C["Pilih jenis: Bank / Cash / E-wallet / dll"]
    C --> D["Pilih workspace: Pribadi atau Usaha"]
    D --> E["Isi saldo awal + tanggal saldo awal"]
    E --> F["Pilih warna dan ikon"]
    F --> G{"Nama sudah dipakai di workspace ini?"}
    G -- "Ya" --> B
    G -- "Tidak" --> H["Simpan wallet"]
    H --> I["Saldo awal dicatat sebagai baris ledger 'opening'"]
    I --> J["Wallet muncul di dashboard"]
```

### D.3 Memisahkan keuangan pribadi dan usaha

```mermaid
flowchart TD
    A["User punya workspace Pribadi"] --> B["Menu → Usaha → Buat Usaha Baru"]
    B --> C["Isi nama usaha, jenis usaha"]
    C --> D["Sistem buat workspace Usaha<br/>+ kategori usaha default"]
    D --> E["Buat wallet usaha<br/>contoh: Kas Warung, Rekening Usaha"]
    E --> F["Setiap transaksi wajib memilih wallet"]
    F --> G["Wallet menentukan workspace transaksi"]
    G --> H["Laporan Pribadi hanya baca wallet Pribadi"]
    G --> I["Laporan Usaha hanya baca wallet Usaha"]
    H --> J["Dashboard Semua: gabungan untuk dilihat<br/>transfer antar-workspace dinetralkan"]
    I --> J
```

### D.4 Mencatat transaksi

```mermaid
flowchart TD
    A["Tekan tombol +"] --> B{"Jenis?"}
    B -- "Pengeluaran / Pemasukan" --> C["Isi nominal"]
    C --> D["Pilih wallet"]
    D --> E["Pilih kategori<br/>hanya kategori dari workspace wallet itu"]
    E --> F["Tanggal, deskripsi, tag, catatan, lampiran opsional"]
    F --> G{"Validasi: nominal > 0, wallet aktif, kategori cocok?"}
    G -- "Gagal" --> C
    G -- "Lolos" --> H["Simpan ke ledger"]
    H --> I["Saldo wallet dihitung ulang"]
    I --> J["Catat ke audit log"]
    J --> K["Kembali ke daftar, tampil notifikasi 'Tersimpan'"]
    B -- "Transfer" --> T["Lihat alur D.5"]
```

### D.5 Transfer antar-wallet

```mermaid
flowchart TD
    A["Tambah → Transfer"] --> B["Pilih wallet asal dan tujuan"]
    B --> C{"Asal = tujuan?"}
    C -- "Ya" --> X["Tolak: wallet harus berbeda"] --> B
    C -- "Tidak" --> D["Isi nominal + biaya admin opsional"]
    D --> E{"Beda workspace?<br/>contoh Pribadi → Usaha"}
    E -- "Tidak" --> G["Jenis: Transfer biasa"]
    E -- "Ya" --> F["Pilih jenis:<br/>Setoran modal / Pinjaman pemilik / Prive / Transfer biasa"]
    F --> G
    G --> H["Buat 1 data TRANSFER dengan ID"]
    H --> I["Buat baris ledger KELUAR di wallet asal"]
    H --> J["Buat baris ledger MASUK di wallet tujuan"]
    I --> K["Jika ada biaya admin: 1 baris EXPENSE terpisah<br/>kategori Biaya Admin"]
    J --> L{"Pinjaman pemilik?"}
    L -- "Ya" --> M["Buat catatan hutang usaha ke pemilik"]
    L -- "Tidak" --> N["Selesai"]
    K --> N
    M --> N
```

Semua langkah H sampai M disimpan dalam **satu transaksi database**: berhasil semua atau batal semua.

### D.6 Membuat kategori

```mermaid
flowchart TD
    A["Menu → Kategori → Tambah"] --> B["Isi nama"]
    B --> C["Pilih jenis: Pemasukan atau Pengeluaran"]
    C --> D["Pilih workspace: Pribadi atau Usaha tertentu"]
    D --> E{"Jadikan subkategori?"}
    E -- "Ya" --> F["Pilih kategori induk<br/>harus jenis dan workspace yang sama"]
    E -- "Tidak" --> G["Kategori utama"]
    F --> H{"Workspace Usaha?"}
    G --> H
    H -- "Ya" --> I["Pilih kelompok laporan:<br/>Omzet / HPP / Biaya Operasional / Pajak / Lainnya"]
    H -- "Tidak" --> J["Pilih warna dan ikon"]
    I --> J
    J --> K{"Nama duplikat di level yang sama?"}
    K -- "Ya" --> B
    K -- "Tidak" --> L["Simpan"]
```

### D.7 Melihat laporan

```mermaid
flowchart TD
    A["Tab Laporan"] --> B["Pilih jenis laporan"]
    B --> C["Pilih workspace / wallet"]
    C --> D["Pilih periode"]
    D --> E["Sistem query ledger:<br/>abaikan transaksi terhapus, transfer, adjustment"]
    E --> F["Tampilkan ringkasan + grafik + tabel"]
    F --> G{"Klik angka?"}
    G -- "Ya" --> H["Tampilkan daftar transaksi penyusunnya"]
    F --> I["Ekspor CSV / Excel / PDF"]
```

### D.8 Mengelola bisnis

```mermaid
flowchart TD
    A["Pilih workspace Usaha"] --> B["Business Overview"]
    B --> C["Catat penjualan → income kategori kelompok Omzet"]
    B --> D["Catat belanja bahan → expense kelompok HPP"]
    B --> E["Catat biaya → expense kelompok Biaya Operasional"]
    B --> F["Hutang piutang"]
    F --> F1["Catat piutang: pelanggan belum bayar"]
    F1 --> F2["Saat dibayar: catat pembayaran → income masuk wallet"]
    F --> F3["Catat hutang: belum bayar supplier"]
    F3 --> F4["Saat dibayar: catat pembayaran → expense keluar wallet"]
    B --> G["Tim"]
    G --> G1["Undang via email + pilih role"]
    G1 --> G2["Anggota terima undangan → hanya lihat workspace ini"]
    B --> H["Laporan laba rugi + arus kas usaha"]
```

---

## E. Database Design

### E.1 Ide besar (penjelasan untuk pemula)

- **Tabel** = seperti sheet di Excel. Setiap baris = 1 data.
- **Primary key (PK)** = nomor unik setiap baris (pakai UUID, contoh `3f2a...`).
- **Foreign key (FK)** = kolom yang "menunjuk" ke baris di tabel lain. Contoh: `transactions.wallet_id` menunjuk ke `wallets.id`.
- **Soft delete** = data tidak benar-benar dihapus, hanya diberi tanda `deleted_at`. Jadi bisa diaudit.

### E.2 ERD

```mermaid
erDiagram
    USERS ||--o{ WORKSPACE_MEMBERS : "bergabung di"
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : "punya anggota"
    WORKSPACES ||--o{ WALLETS : "punya"
    WORKSPACES ||--o{ CATEGORIES : "punya"
    WORKSPACES ||--o{ TAGS : "punya"
    WALLETS ||--o{ TRANSACTIONS : "mencatat"
    CATEGORIES ||--o{ TRANSACTIONS : "mengelompokkan"
    CATEGORIES ||--o{ CATEGORIES : "induk dari"
    TRANSFERS ||--|{ TRANSACTIONS : "terdiri dari 2 kaki"
    TRANSACTIONS ||--o{ TRANSACTIONS : "refund dari"
    TRANSACTIONS ||--o{ ATTACHMENTS : "punya bukti"
    TRANSACTIONS ||--o{ TRANSACTION_TAGS : "diberi"
    TAGS ||--o{ TRANSACTION_TAGS : "dipakai di"
    WORKSPACES ||--o{ CONTACTS : "punya"
    CONTACTS ||--o{ DEBTS : "terkait"
    WORKSPACES ||--o{ DEBTS : "punya"
    DEBTS ||--o{ DEBT_PAYMENTS : "dicicil"
    TRANSACTIONS ||--o| DEBT_PAYMENTS : "dibayar lewat"
    WORKSPACES ||--o{ BUDGETS : "punya"
    CATEGORIES ||--o{ BUDGETS : "dibatasi"
    WORKSPACES ||--o{ RECURRING_TRANSACTIONS : "punya"
    WORKSPACES ||--o{ FINANCIAL_GOALS : "punya"
    WORKSPACES ||--o{ IMPORT_BATCHES : "punya"
    IMPORT_BATCHES ||--o{ TRANSACTIONS : "mengimpor"
    WORKSPACES ||--o{ CATEGORY_RULES : "punya"
    CATEGORIES ||--o{ CATEGORY_RULES : "dituju"
    WORKSPACES ||--o{ IMPORT_PRESETS : "punya"
    USERS ||--o{ AUDIT_LOGS : "melakukan"
    ATTACHMENTS ||--o| RECEIPT_SCANS : "dibaca AI"

    USERS {
        uuid id PK
        string email UK
        string full_name
        string timezone "default Asia/Jakarta"
        timestamp created_at
    }
    WORKSPACES {
        uuid id PK
        string name
        string type "personal atau business"
        uuid owner_id FK
        string currency "IDR"
        timestamp archived_at
        timestamp created_at
    }
    WORKSPACE_MEMBERS {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        string role "owner admin finance viewer"
        string status "invited active removed"
        timestamp created_at
    }
    WALLETS {
        uuid id PK
        uuid workspace_id FK
        string name
        string wallet_type "bank cash ewallet savings credit other"
        bigint opening_balance "rupiah, integer"
        date opening_date
        boolean include_in_total
        string color
        string icon
        text notes
        int sort_order
        timestamp archived_at
    }
    CATEGORIES {
        uuid id PK
        uuid workspace_id FK
        uuid parent_id FK "null jika kategori utama"
        string name
        string kind "income atau expense"
        string report_group "revenue cogs opex tax other_income other_expense personal"
        string color
        string icon
        boolean is_default
        timestamp archived_at
    }
    TRANSACTIONS {
        uuid id PK
        uuid workspace_id FK
        uuid wallet_id FK
        uuid category_id FK "null untuk transfer dan adjustment"
        string type "income expense transfer_out transfer_in refund adjustment opening"
        bigint amount "selalu positif"
        int direction "+1 masuk, -1 keluar"
        timestamp occurred_at
        string description
        text notes
        string status "cleared pending void"
        uuid transfer_id FK
        uuid refund_of_id FK
        uuid import_batch_id FK
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }
    TRANSFERS {
        uuid id PK
        uuid from_wallet_id FK
        uuid to_wallet_id FK
        bigint amount
        string transfer_kind "regular capital_injection owner_loan owner_draw"
        timestamp occurred_at
        uuid created_by FK
        timestamp deleted_at
    }
    ATTACHMENTS {
        uuid id PK
        uuid transaction_id FK
        string file_path
        string mime_type
        int size_bytes
        timestamp created_at
    }
    TAGS {
        uuid id PK
        uuid workspace_id FK
        string name
    }
    TRANSACTION_TAGS {
        uuid transaction_id FK
        uuid tag_id FK
    }
    CONTACTS {
        uuid id PK
        uuid workspace_id FK
        string name
        string phone
        string contact_type "customer supplier owner other"
    }
    DEBTS {
        uuid id PK
        uuid workspace_id FK
        uuid contact_id FK
        string direction "payable atau receivable"
        bigint amount
        date due_date
        string status "open partial paid written_off"
        uuid source_transfer_id FK "untuk pinjaman pemilik"
        text notes
    }
    DEBT_PAYMENTS {
        uuid id PK
        uuid debt_id FK
        uuid transaction_id FK
        bigint amount
        date paid_at
    }
    BUDGETS {
        uuid id PK
        uuid workspace_id FK
        uuid category_id FK
        bigint amount
        string period "monthly weekly"
        date start_date
    }
    RECURRING_TRANSACTIONS {
        uuid id PK
        uuid workspace_id FK
        json template "isi transaksi"
        string frequency "daily weekly monthly yearly"
        date next_run_date
        boolean auto_post "atau jadi pengingat"
        timestamp paused_at
    }
    FINANCIAL_GOALS {
        uuid id PK
        uuid workspace_id FK
        uuid wallet_id FK "wallet penampung opsional"
        string name
        bigint target_amount
        date target_date
    }
    IMPORT_BATCHES {
        uuid id PK
        uuid workspace_id FK
        string file_name
        int row_count
        string status "draft committed reverted"
        uuid created_by FK
        timestamp created_at
    }
    CATEGORY_RULES {
        uuid id PK
        uuid workspace_id FK
        string keyword "contoh: grab"
        string match_type "contains equals starts_with"
        string direction_filter "any income expense"
        uuid category_id FK
        int priority
        string source "default user learned"
    }
    IMPORT_PRESETS {
        uuid id PK
        uuid workspace_id FK
        string name "contoh: Mutasi BCA saya"
        json column_mapping
        string date_format
    }
    AUDIT_LOGS {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        string action "create update delete restore login"
        string entity_type
        uuid entity_id
        json before_data
        json after_data
        timestamp created_at
    }
    RECEIPT_SCANS {
        uuid id PK
        uuid attachment_id FK
        string provider
        json raw_result
        string status "processing done failed"
        timestamp created_at
    }
```

### E.3 Penjelasan relasi penting

| Relasi | Arti | Kenapa penting |
|---|---|---|
| `workspaces` ← `wallets` | Setiap wallet milik **tepat satu** workspace | Inilah yang memisahkan pribadi dan usaha |
| `wallets` ← `transactions` | Setiap transaksi **wajib** punya wallet | Tidak ada transaksi "melayang" tanpa sumber uang |
| `transactions.workspace_id` | Disalin dari wallet saat disimpan | Query laporan lebih cepat, dan aturan keamanan lebih mudah |
| `transfers` ← 2 `transactions` | 1 transfer = 1 baris `transfer_out` + 1 baris `transfer_in` dengan `transfer_id` sama | Saldo dua wallet berubah, tapi tidak ada income/expense palsu |
| `transactions.refund_of_id` | Refund menunjuk ke transaksi asli | Refund tidak bisa melebihi nominal asli; laporan bisa mengurangi kategori yang benar |
| `categories.parent_id` | Subkategori menunjuk ke kategori induk | Maksimal 2 level (induk → anak) supaya tidak rumit |
| `categories.report_group` | Kategori usaha dikelompokkan ke Omzet/HPP/Biaya | Laba rugi bisa dihitung otomatis dari kategori custom |
| `workspace_members` | Siapa boleh akses workspace mana, dengan role apa | Dasar multi-user dan isolasi data |
| `debts` ← `debt_payments` → `transactions` | Hutang/piutang dicicil, setiap cicilan adalah transaksi nyata di wallet | Saldo wallet dan sisa hutang selalu sinkron |
| `import_batches` ← `transactions` | Transaksi hasil impor ditandai batch-nya | Bisa dibatalkan satu batch sekaligus |
| `category_rules` → `categories` | Kata kunci deskripsi → kategori, per workspace | Kategori otomatis saat impor dan saat input manual, tanpa AI |
| `import_presets` | Pemetaan kolom file yang disimpan user | Impor mutasi bulan berikutnya tinggal upload |
| `audit_logs` | Catatan siapa mengubah apa, sebelum dan sesudah | Kebutuhan audit + investigasi kesalahan |

### E.4 Kenapa rancangan ini tidak perlu dibongkar nanti

- **Workspace sejak hari pertama.** Walau MVP hanya pribadi, semua data sudah menempel ke workspace. Saat fitur usaha dan tim datang, tidak perlu migrasi besar.
- **Kolom `currency`** sudah ada di workspace. Multi-mata-uang tinggal ditambah.
- **Attachments terpisah dari AI.** Fase 1 sudah upload struk; Fase 4 tinggal menambah `receipt_scans`.
- **Ledger sebagai sumber kebenaran.** Fitur baru apa pun (laporan, AI) cukup **membaca** ledger.

### E.5 Keamanan data di level database

- Aktifkan **Row Level Security** di semua tabel: baris hanya bisa dibaca jika `workspace_id` termasuk workspace tempat user menjadi anggota aktif.
- Role dicek **di server/database**, bukan hanya disembunyikan tombolnya di tampilan.
- File struk disimpan di folder per workspace, link akses bersifat sementara (signed URL).
- Index yang disarankan: `transactions (workspace_id, occurred_at)`, `transactions (wallet_id, occurred_at)`, `transactions (transfer_id)`, `transactions (category_id)`.

---

## F. Business Rules

### F.1 Aturan dasar uang

1. Nominal disimpan sebagai **bilangan bulat rupiah** (`BIGINT`). Rp25.000 disimpan `25000`.
2. `amount` selalu **positif**. Arah ditentukan kolom `direction` (+1 masuk, −1 keluar).
3. Waktu disimpan dalam UTC, ditampilkan sesuai zona waktu user (default WIB). "Bulan ini" dihitung berdasarkan zona waktu user.
4. Transaksi dengan `deleted_at` terisi atau `status = void` **tidak ikut** perhitungan apa pun.

### F.2 Perhitungan saldo wallet

```
Saldo wallet = jumlah (amount × direction) semua transaksi aktif di wallet itu
```

Saldo awal dicatat sebagai transaksi jenis `opening` (direction +1, atau −1 jika saldo awal minus misal kartu kredit). Jadi rumusnya satu saja, tanpa pengecualian.

| Jenis | direction | Contoh |
|---|---|---|
| opening | +1 / −1 | Saldo awal BCA Rp5.000.000 |
| income | +1 | Gaji masuk |
| expense | −1 | Beli makan |
| transfer_out | −1 | Kaki keluar dari BCA |
| transfer_in | +1 | Kaki masuk ke Rekening Usaha |
| refund | +1 (refund pengeluaran) / −1 (kembalikan uang pelanggan) | Barang dikembalikan |
| adjustment | +1 / −1 | Koreksi selisih |

- Boleh menyimpan **saldo cache** di tabel wallet untuk kecepatan, tetapi **wajib bisa direkonsiliasi**: tugas otomatis harian membandingkan cache dengan hasil penjumlahan ledger. Jika beda, ledger yang benar dan dicatat sebagai peringatan.
- **Saldo boleh negatif** (misal kartu kredit atau cash belum dicatat), tetapi sistem menampilkan peringatan untuk wallet jenis Cash/Bank/E-wallet.

### F.3 Pemasukan dan pengeluaran

```
Pemasukan periode   = Σ income
Pengeluaran periode = Σ expense − Σ refund atas expense
Net cash flow       = Pemasukan − Pengeluaran
```

Yang **tidak** termasuk pemasukan/pengeluaran:
- transfer_in / transfer_out (antar-wallet milik sendiri)
- adjustment (koreksi, bukan aktivitas ekonomi)
- opening (saldo awal)
- setoran modal dan pinjaman pemilik (lihat F.5)

### F.4 Transfer

1. Satu transfer = **satu baris `transfers`** + **dua baris transaksi** (`transfer_out` dan `transfer_in`) dengan `transfer_id` sama dan nominal sama.
2. Wallet asal ≠ wallet tujuan.
3. Ketiga baris dibuat, diubah, dan dihapus **bersamaan** (satu transaksi database). Tidak boleh ada kaki yatim.
4. **Biaya admin** dicatat sebagai `expense` terpisah di wallet asal, kategori "Biaya Admin Bank". Jadi nominal kedua kaki tetap sama.
5. Dalam **laporan gabungan "Semua"**: transfer tidak dihitung sebagai pemasukan maupun pengeluaran. Total saldo tidak berubah karena transfer.
6. Dalam **laporan satu workspace** dan transfer melewati batas workspace: transfer ditampilkan sebagai baris terpisah "Transfer masuk dari Pribadi" / "Transfer keluar ke Usaha", **bukan** income/expense.

### F.5 Transfer pribadi ↔ usaha (klasifikasi)

| Jenis | Arah | Efek di usaha | Efek di pribadi | Masuk laba rugi? |
|---|---|---|---|---|
| **Transfer biasa** | Bebas | Saldo naik/turun | Saldo turun/naik | Tidak |
| **Setoran modal** | Pribadi → Usaha | Menambah **modal disetor** | Tampil sebagai "Investasi ke usaha" | **Tidak** (bukan omzet) |
| **Pinjaman pemilik** | Pribadi → Usaha | Membuat **hutang usaha ke pemilik** (otomatis di tabel `debts`) | Membuat **piutang pribadi** (opsional) | **Tidak** |
| **Prive / ambil untuk pribadi** | Usaha → Pribadi | Mengurangi modal (penarikan pemilik) | Tampil sebagai "Dari usaha" | **Tidak** (bukan biaya usaha) |
| **Pengembalian pinjaman** | Usaha → Pribadi | Mengurangi hutang ke pemilik | — | Tidak |

Ini menjawab pertanyaan **"berapa uang pribadi yang dipakai untuk bisnis?"** = Σ setoran modal + Σ pinjaman pemilik − Σ prive − Σ pengembalian pinjaman.

**Kasus khusus:** bayar kebutuhan usaha langsung pakai wallet pribadi (misal beli bahan baku pakai GoPay pribadi). Rekomendasi: catat sebagai **2 langkah otomatis** — transfer "Pinjaman pemilik/Setoran modal" Pribadi → wallet usaha virtual "Dibayar Pemilik", lalu expense HPP dari wallet itu. Di UI, cukup satu centang **"Dibayar pakai uang pribadi"** saat mencatat pengeluaran usaha.

### F.6 Omzet, modal, dan keuntungan usaha

Setiap kategori usaha punya `report_group`:

| report_group | Contoh kategori | Masuk ke |
|---|---|---|
| revenue | Penjualan, Jasa | **Omzet** |
| cogs | Bahan baku, Kemasan | **HPP** (harga pokok penjualan) |
| opex | Gaji, Sewa, Listrik, Marketing, Pengiriman, Biaya admin | **Biaya operasional** |
| tax | Pajak | **Pajak** |
| other_income | Bunga bank, pendapatan lain | Pendapatan lain |
| other_expense | Denda, kerugian lain | Beban lain |

```
Omzet            = Σ income kategori revenue − Σ refund ke pelanggan
Laba kotor       = Omzet − HPP
Laba operasional = Laba kotor − Biaya operasional
Laba bersih      = Laba operasional + Pendapatan lain − Beban lain − Pajak
```

**Bukan bagian laba rugi:** setoran modal, pinjaman pemilik, prive, transfer, adjustment, pembelian aset besar (opsional dicatat sebagai kategori "Aset", Fase lanjut).

**Margin laba** = Laba bersih ÷ Omzet × 100%. Jika omzet 0, tampilkan "—", jangan bagi nol.

**Catatan basis pencatatan:** MVP memakai **basis kas** (dicatat saat uang benar-benar masuk/keluar). Piutang yang belum dibayar **tidak** dihitung omzet sampai dibayar; ditampilkan terpisah sebagai "Piutang berjalan". Ini lebih mudah dipahami UMKM. Basis akrual bisa jadi opsi nanti.

### F.7 Refund

1. Refund wajib terhubung ke transaksi asli (`refund_of_id`).
2. Total refund ≤ nominal transaksi asli.
3. Refund pengeluaran (+1): mengurangi total pengeluaran kategori aslinya, **bukan** menambah pemasukan.
4. Refund ke pelanggan (−1): mengurangi omzet, **bukan** menambah biaya.
5. Jika transaksi asli dihapus, refund terkait juga ikut dihapus (dengan konfirmasi).

### F.8 Adjustment (penyesuaian saldo)

- Dipakai saat saldo di aplikasi berbeda dengan saldo asli (misal cek mutasi bank).
- User mengisi **saldo sebenarnya**, sistem menghitung selisih dan membuat 1 transaksi adjustment.
- **Wajib** mengisi alasan.
- Tidak masuk laporan pemasukan/pengeluaran/laba rugi, tetapi terlihat di riwayat wallet dan laporan arus kas sebagai baris "Penyesuaian".

### F.9 Hutang dan piutang

- **Piutang** (receivable): orang lain berhutang ke usaha. **Hutang** (payable): usaha berhutang ke orang lain.
- Membuat hutang/piutang **tidak** mengubah saldo wallet (belum ada uang berpindah).
- Pembayaran = transaksi nyata di wallet + baris `debt_payments`.
  - Bayar piutang diterima → income (kategori Penjualan jika dari penjualan, atau "Penerimaan Piutang").
  - Bayar hutang → expense (kategori sesuai, misal Bahan Baku).
- Sisa = nominal − Σ pembayaran. Status otomatis: open → partial → paid.
- Pembayaran tidak boleh melebihi sisa.

### F.10 Kategori

- Kategori default **disalin** ke setiap workspace saat dibuat, lalu bebas diubah (tidak ada kategori hardcoded permanen di kode).
- Kategori hanya bisa dipakai oleh transaksi di **workspace yang sama**.
- `kind` kategori harus cocok dengan jenis transaksi (kategori pengeluaran tidak bisa untuk income).
- Kategori yang sudah dipakai: tidak bisa dihapus, hanya diarsipkan atau digabung. Saat digabung, semua transaksi dipindah ke kategori tujuan dan dicatat di audit log.
- Subkategori maksimal 1 level di bawah induk.

### F.11 Budget, transaksi berulang, target

- **Budget**: realisasi = pengeluaran kategori (termasuk subkategorinya) di periode, dikurangi refund. Notifikasi di 80% dan 100%.
- **Transaksi berulang**: tugas terjadwal harian membuat transaksi (jika `auto_post`) atau pengingat. Tanggal 31 di bulan pendek → jatuh ke hari terakhir bulan itu. Tidak boleh membuat dobel untuk tanggal yang sama.
- **Target tabungan**: progres = saldo wallet penampung (jika dipilih) atau Σ transfer yang ditandai untuk target.

### F.12 Hapus dan edit

- Hapus = **soft delete** (`deleted_at`). Tampil di "Sampah" selama 30 hari, bisa dipulihkan.
- Setiap create/update/delete/restore transaksi, wallet, kategori, dan perubahan role dicatat di `audit_logs` beserta data sebelum dan sesudah.
- Mengedit transaksi lama otomatis membuat saldo dihitung ulang dari ledger.

### F.13 Hak akses per role

| Aksi | Owner | Admin | Finance | Viewer |
|---|---|---|---|---|
| Lihat dashboard & laporan | ✅ | ✅ | ✅ | ✅ |
| Tambah/edit transaksi | ✅ | ✅ | ✅ | ❌ |
| Hapus transaksi | ✅ | ✅ | Hanya miliknya, ≤ 24 jam | ❌ |
| Kelola wallet & kategori | ✅ | ✅ | ❌ | ❌ |
| Impor/ekspor | ✅ | ✅ | ✅ ekspor saja | ❌ |
| Undang/hapus anggota, ubah role | ✅ | ✅ (tidak bisa ubah Owner) | ❌ | ❌ |
| Lihat log aktivitas | ✅ | ✅ | ❌ | ❌ |
| Hapus/transfer kepemilikan workspace | ✅ | ❌ | ❌ | ❌ |

- Workspace **Pribadi** tidak bisa mengundang anggota (hanya pemiliknya).
- Setiap workspace harus selalu punya minimal 1 Owner.
- Anggota usaha **tidak pernah** melihat workspace Pribadi pemilik, termasuk pada dashboard "Semua" miliknya sendiri.

---

## G. Edge Case dan Validasi

### G.1 Validasi input

| Field | Aturan |
|---|---|
| Nominal | Wajib, angka bulat > 0, maksimal Rp999.999.999.999. Input "25rb", "25.000", "25,000" dibersihkan jadi 25000 |
| Tanggal | Wajib. Boleh masa lalu. Masa depan > 1 tahun ditolak; masa depan ≤ 1 tahun diberi status `pending` |
| Wallet | Wajib, aktif (tidak diarsip), user punya akses tulis |
| Kategori | Wajib untuk income/expense; harus satu workspace dan kind cocok |
| Deskripsi | Opsional, maks 200 karakter |
| Lampiran | JPG/PNG/WebP/PDF/HEIC, maks 10 MB, maks 5 file per transaksi |
| Nama wallet/kategori | Wajib, maks 50 karakter, unik di workspace (tidak peka huruf besar/kecil) |

### G.2 Skenario yang wajib diuji

**Saldo dan transaksi**
1. Tambah income lalu hapus → saldo kembali seperti semula.
2. Edit nominal transaksi lama (3 bulan lalu) → saldo sekarang ikut berubah dengan benar.
3. Pindahkan transaksi dari wallet A ke wallet B lewat edit → saldo A naik, B turun.
4. Pindahkan transaksi ke wallet di workspace lain → kategori wajib diganti ke kategori workspace baru.
5. Saldo awal diubah setelah ada transaksi → saldo berjalan ikut menyesuaikan.
6. Saldo awal dengan tanggal setelah transaksi pertama → tampilkan peringatan.
7. Saldo menjadi negatif → transaksi tetap tersimpan, muncul peringatan.
8. Simpan dobel karena tombol ditekan 2 kali / sinyal lemah → hanya 1 transaksi tersimpan (gunakan *idempotency key*).

**Transfer**
9. Transfer ke wallet yang sama → ditolak.
10. Hapus salah satu kaki transfer → kedua kaki dan data transfer ikut terhapus.
11. Edit nominal transfer → kedua kaki berubah bersamaan.
12. Transfer dengan biaya admin → total dashboard turun sebesar biaya admin saja.
13. Transfer Pribadi → Usaha jenis setoran modal → omzet usaha tidak berubah, pemasukan gabungan tidak berubah.
14. Prive Usaha → Pribadi → biaya operasional usaha tidak berubah.
15. Wallet tujuan diarsip setelah transfer → riwayat tetap terlihat.
16. Koneksi putus di tengah penyimpanan transfer → tidak ada kaki yatim (rollback).

**Refund dan adjustment**
17. Refund melebihi nominal asli → ditolak.
18. Dua kali refund sebagian (total ≤ asli) → diterima.
19. Refund atas transaksi bulan lalu, dicatat bulan ini → mengurangi pengeluaran bulan ini (basis kas), ditandai "refund dari Okt".
20. Adjustment → tidak muncul di laporan pengeluaran.

**Kategori**
21. Hapus kategori yang sudah dipakai → ditolak, tawarkan arsip/gabung.
22. Gabung kategori A ke B → semua transaksi pindah, budget A dipindah/dihapus dengan konfirmasi.
23. Ubah kind kategori yang sudah dipakai → ditolak.
24. Arsip kategori induk → subkategori ikut diarsip.

**Periode dan waktu**
25. Transaksi jam 23:30 WIB tanggal 30 Nov → masuk November, bukan Desember (cek konversi UTC).
26. User ganti zona waktu → laporan menyesuaikan.
27. Transaksi berulang tanggal 31 di bulan Februari → jatuh tanggal 28/29.
28. Filter rentang tanggal terbalik (akhir < awal) → ditolak.

**Multi-user dan keamanan**
29. User A mencoba membuka URL transaksi milik user B → 404 (jangan bocorkan bahwa datanya ada).
30. Viewer mencoba memanggil API tambah transaksi langsung → ditolak di server.
31. Anggota dihapus dari workspace saat sedang login → akses berikutnya ditolak.
32. Owner terakhir mencoba keluar dari workspace → ditolak, harus transfer kepemilikan dulu.
33. Dua anggota mengedit transaksi yang sama bersamaan → yang kedua mendapat peringatan "data sudah berubah".
34. Brute force login → dibatasi (rate limit).

**Impor bulk**
35. File dengan format tanggal campur (01/11/2026 dan 2026-11-01) → dikenali atau ditandai error per baris.
36. Nominal dengan format "Rp 1.250.000,00" → dibaca 1250000.
37. Baris duplikat dengan data yang sudah ada → ditandai, default dilewati.
38. Kategori di file tidak ada → tawarkan buat baru atau pilih yang ada.
39. File 10.000 baris → diproses bertahap, tidak membuat aplikasi hang.
40. Batalkan impor → semua transaksi batch itu terhapus, saldo kembali.

**AI (Fase 4)**
41. Struk buram → AI gagal, form tetap bisa diisi manual.
42. Total struk tidak sama dengan jumlah item → tampilkan peringatan.
43. Pertanyaan tentang data yang tidak ada ("pengeluaran tahun 2019") → AI menjawab data tidak tersedia.

### G.3 Pengecekan otomatis harian (rekonsiliasi)

- Saldo cache setiap wallet = Σ ledger.
- Setiap `transfer_id` punya tepat 2 kaki aktif dengan nominal sama, atau 0 kaki (terhapus semua).
- Tidak ada transaksi yang `workspace_id`-nya beda dengan workspace wallet-nya.
- Total refund per transaksi ≤ nominal asli.
- Σ debt_payments ≤ nominal debt.

---

## H. Development Roadmap

```mermaid
flowchart LR
    P1["Fase 1 MVP<br/>Inti + impor Excel<br/>8–12 minggu"] --> P2["Fase 2<br/>Usaha + tim<br/>4–6 minggu"]
    P2 --> P3["Fase 3<br/>Laporan + perencanaan<br/>4–6 minggu"]
    P3 --> P4["Fase 4<br/>AI + otomasi<br/>4–8 minggu"]
```

### Fase 1 — Core Financial Management (MVP)

**Tujuan:** satu orang bisa mencatat keuangan pribadinya dengan akurat dari HP.

- Setup project, database, auth (daftar, login, logout, reset password, verifikasi email)
- Tabel: users, workspaces, workspace_members, wallets, categories, transactions, transfers, attachments, tags, audit_logs
- Workspace Pribadi otomatis + kategori default
- Wallet CRUD + arsip + saldo awal
- Transaksi: income, expense, transfer, adjustment; edit; soft delete + sampah
- Kategori custom + subkategori
- Upload bukti transaksi (foto/PDF)
- Dashboard dasar: total saldo, masuk/keluar bulan ini, net cash flow, transaksi terakhir, kategori terbesar
- Cari & filter transaksi
- **Impor Excel/CSV** (template resmi, pemetaan kolom, aturan kata kunci kategori, pratinjau, deteksi duplikat, batalkan impor) — lihat bagian 2.4
- Tabel tambahan: import_batches, category_rules
- PWA (bisa "Add to Home Screen")
- Row Level Security + audit log
- **Selesai jika:** semua Acceptance Criteria bertanda F1 lulus.

### Fase 2 — Business Management

- Buat workspace Usaha + kategori usaha default dengan report_group
- Dashboard pemilihan konteks (Semua / Pribadi / Usaha)
- Transfer antar-workspace dengan klasifikasi (modal, pinjaman pemilik, prive)
- Refund terhubung
- Business Overview: omzet, HPP, biaya, laba rugi sederhana
- Kontak + hutang piutang + pembayaran cicilan
- Undang anggota + role (Owner/Admin/Finance/Viewer)
- Halaman log aktivitas

### Fase 3 — Analytics & Reporting

- Laporan arus kas, per kategori, laba rugi lengkap, perbandingan bulan
- Grafik lengkap dashboard + distribusi saldo
- Ekspor CSV/Excel/PDF
- Preset pemetaan kolom (import_presets) + aksi massal di daftar transaksi (ubah kategori, hapus)
- Budget + notifikasi
- Transaksi berulang
- Target tabungan
- Notifikasi kondisi keuangan

### Fase 4 — AI Assistant & Automation

- **Scan struk**: foto → draft transaksi → konfirmasi
- **Input kalimat**: "parkir 5rb cash" → draft
- **Asisten tanya-jawab**: query database aman (hanya baca, hanya workspace user) → AI merangkai jawaban + menampilkan angka sumber
- Saran kategori otomatis dari riwayat
- Insight bulanan ("Pengeluaran makan naik 30% dari bulan lalu")
- Kuota pemakaian AI per user (kontrol biaya)

---

## I. Acceptance Criteria

Format: **Diberikan** (kondisi awal) → **Ketika** (aksi) → **Maka** (hasil yang bisa dicek). Kode F1–F4 = fase.

### Akun & Keamanan
| ID | Kriteria |
|---|---|
| AC-01 (F1) | Diberikan email belum terdaftar, ketika user daftar dengan password ≥ 8 karakter, maka akun dibuat, email verifikasi terkirim, dan workspace "Pribadi" beserta kategori default otomatis tersedia. |
| AC-02 (F1) | Diberikan email sudah terdaftar, ketika daftar lagi, maka muncul pesan "Email sudah digunakan" dan tidak ada akun baru. |
| AC-03 (F1) | Ketika login salah 5 kali berturut-turut, maka login dikunci 15 menit. |
| AC-04 (F1) | Ketika user meminta reset password, maka link reset (berlaku 1 jam) terkirim ke email, dan password lama tidak berlaku setelah diganti. |
| AC-05 (F1) | Diberikan user A dan B, ketika A mengakses ID transaksi/wallet milik B lewat URL atau API, maka respons 404 dan tidak ada data B yang terkirim. |
| AC-06 (F1) | Ketika logout, maka sesi berakhir dan halaman yang butuh login mengarah ke /login. |

### Wallet
| ID | Kriteria |
|---|---|
| AC-10 (F1) | Ketika user membuat wallet "Jago" jenis Bank dengan saldo awal Rp1.000.000, maka wallet tampil dengan saldo Rp1.000.000 dan total saldo dashboard naik Rp1.000.000. |
| AC-11 (F1) | Ketika user membuat wallet dengan nama yang sudah ada di workspace yang sama (beda huruf besar/kecil), maka ditolak dengan pesan jelas. |
| AC-12 (F1) | Diberikan wallet sudah punya transaksi, ketika user mencoba menghapus, maka tombol hapus tidak tersedia dan hanya ada "Arsipkan". |
| AC-13 (F1) | Ketika wallet diarsipkan, maka wallet tidak muncul di pilihan form transaksi baru, tetapi riwayat transaksinya tetap muncul di laporan. |
| AC-14 (F1) | Diberikan "masuk total saldo" = tidak, maka saldo wallet itu tidak dihitung di total saldo dashboard. |

### Transaksi
| ID | Kriteria |
|---|---|
| AC-20 (F1) | Diberikan wallet Cash saldo Rp300.000, ketika dicatat expense Rp25.000, maka saldo menjadi Rp275.000 dan pengeluaran bulan ini naik Rp25.000. |
| AC-21 (F1) | Ketika nominal kosong, 0, atau negatif, maka tombol simpan menampilkan error dan data tidak tersimpan. |
| AC-22 (F1) | Ketika transaksi dihapus dan dikonfirmasi, maka saldo kembali, transaksi pindah ke Sampah, dan audit log mencatat data sebelum dihapus. |
| AC-23 (F1) | Ketika transaksi di Sampah dipulihkan, maka saldo dan laporan kembali seperti sebelum dihapus. |
| AC-24 (F1) | Ketika tombol simpan ditekan 2 kali cepat, maka hanya 1 transaksi tersimpan. |
| AC-25 (F1) | Ketika user mencari "indomaret", maka muncul semua transaksi yang deskripsi atau catatannya mengandung kata itu, tanpa peduli huruf besar/kecil. |
| AC-26 (F1) | Ketika filter wallet + kategori + periode digabung, maka hanya transaksi yang memenuhi semua filter yang tampil, dan total di atas daftar sama dengan jumlah transaksi yang tampil. |
| AC-27 (F1) | Ketika foto struk 4 MB diunggah, maka lampiran tersimpan dan bisa dibuka hanya oleh anggota workspace. File 15 MB ditolak. |
| AC-28 (F1) | Diberikan transaksi jam 23:30 WIB tanggal 30 November, maka transaksi masuk laporan November. |

### Transfer
| ID | Kriteria |
|---|---|
| AC-30 (F1) | Diberikan BCA Rp5.000.000 dan Jago Rp0, ketika transfer Rp1.000.000 BCA → Jago, maka BCA Rp4.000.000, Jago Rp1.000.000, total saldo tetap Rp5.000.000, dan pemasukan/pengeluaran bulan ini tidak berubah. |
| AC-31 (F1) | Ketika transfer dibuat, maka tercipta tepat 2 baris transaksi dengan transfer_id yang sama. |
| AC-32 (F1) | Ketika transfer dengan biaya admin Rp6.500, maka total saldo turun Rp6.500 dan pengeluaran kategori Biaya Admin naik Rp6.500. |
| AC-33 (F1) | Ketika salah satu kaki transfer dihapus, maka kaki lainnya ikut terhapus. |
| AC-34 (F1) | Ketika wallet asal = wallet tujuan, maka transfer ditolak. |
| AC-35 (F2) | Ketika transfer Pribadi → Usaha jenis "Setoran modal" Rp2.000.000, maka omzet usaha tidak berubah, "Modal disetor" bertambah Rp2.000.000, dan "Uang pribadi untuk usaha" bertambah Rp2.000.000. |
| AC-36 (F2) | Ketika transfer jenis "Pinjaman pemilik", maka tercipta hutang usaha ke pemilik dengan nominal yang sama. |
| AC-37 (F2) | Ketika transfer Usaha → Pribadi jenis "Prive", maka biaya operasional dan laba usaha tidak berubah. |

### Kategori
| ID | Kriteria |
|---|---|
| AC-40 (F1) | Ketika user membuat kategori "Kopi" sebagai subkategori "Makanan", maka "Kopi" tampil di bawah "Makanan" dan pengeluaran "Kopi" ikut dijumlahkan ke "Makanan" di laporan. |
| AC-41 (F1) | Ketika kategori yang sudah dipakai dihapus, maka ditolak dengan pilihan Arsipkan atau Gabungkan. |
| AC-42 (F1) | Ketika kategori A digabung ke B, maka semua transaksi A pindah ke B dan total laporan tidak berubah. |
| AC-43 (F1) | Ketika mencatat transaksi di wallet Pribadi, maka pilihan kategori hanya menampilkan kategori Pribadi dengan jenis yang sesuai. |
| AC-44 (F1) | Ketika user mengubah warna/ikon kategori, maka perubahan tampil di semua transaksi terkait. |

### Usaha
| ID | Kriteria |
|---|---|
| AC-50 (F2) | Diberikan omzet Rp18jt, HPP Rp7jt, biaya operasional Rp6,5jt, pajak Rp180rb, maka laporan menampilkan laba kotor Rp11jt dan laba bersih Rp4.320.000. |
| AC-51 (F2) | Diberikan omzet Rp0, maka margin tampil "—" dan tidak error. |
| AC-52 (F2) | Ketika piutang Rp1.200.000 dibayar Rp500.000, maka status "Sebagian", sisa Rp700.000, dan saldo wallet penerima naik Rp500.000. |
| AC-53 (F2) | Ketika pembayaran melebihi sisa piutang, maka ditolak. |
| AC-54 (F2) | Ketika refund Rp50.000 atas penjualan Rp200.000, maka omzet berkurang Rp50.000 dan biaya tidak berubah. |
| AC-55 (F2) | Ketika refund melebihi nominal asli, maka ditolak. |

### Tim & Role
| ID | Kriteria |
|---|---|
| AC-60 (F2) | Ketika Owner mengundang email dengan role Finance, maka undangan terkirim dan setelah diterima, anggota hanya melihat workspace usaha itu. |
| AC-61 (F2) | Diberikan role Viewer, ketika memanggil API buat transaksi, maka respons 403. |
| AC-62 (F2) | Diberikan Owner terakhir, ketika mencoba keluar, maka ditolak. |
| AC-63 (F2) | Ketika role anggota diubah, maka audit log mencatat siapa mengubah, dari role apa ke role apa. |
| AC-64 (F2) | Anggota usaha tidak bisa melihat saldo atau transaksi workspace Pribadi milik Owner dalam kondisi apa pun. |

### Dashboard & Laporan
| ID | Kriteria |
|---|---|
| AC-70 (F1) | Total saldo dashboard = jumlah saldo semua wallet aktif yang "masuk total". |
| AC-71 (F2) | Total saldo "Semua" = saldo Pribadi + saldo semua Usaha yang user miliki. |
| AC-72 (F1) | Net cash flow = pemasukan − pengeluaran periode; transfer dan adjustment tidak ikut. |
| AC-73 (F3) | Ketika user klik angka di laporan kategori, maka tampil daftar transaksi yang jumlahnya persis sama dengan angka itu. |
| AC-74 (F3) | Ekspor CSV berisi kolom tanggal, deskripsi, nominal, jenis, wallet, kategori, tag, catatan, dan jumlah baris sama dengan filter aktif. |
| AC-75 (F3) | Laporan perbandingan menampilkan persentase naik/turun; jika bulan lalu 0, tampil "Baru" bukan error. |

### Impor Bulk
| ID | Kriteria |
|---|---|
| AC-80 (F1) | Ketika file CSV 100 baris valid diimpor dan dikonfirmasi, maka 100 transaksi tersimpan dengan import_batch_id yang sama. |
| AC-81 (F1) | Diberikan 3 baris error, maka pratinjau menandai 3 baris itu beserta alasannya, dan baris lain tetap bisa diimpor. |
| AC-82 (F1) | Diberikan baris yang mirip transaksi yang sudah ada (tanggal, nominal, deskripsi sama), maka ditandai "Kemungkinan duplikat" dan default tidak diimpor. |
| AC-83 (F1) | Ketika impor dibatalkan, maka semua transaksi batch itu terhapus dan saldo kembali seperti sebelum impor. |
| AC-84 (F1) | Jika terjadi error saat menyimpan, maka tidak ada satu pun baris yang tersimpan (atomik). |
| AC-85 (F1) | Diberikan aturan "grab" → Transportasi, ketika file berisi deskripsi "GRAB* A-12345", maka baris otomatis berkategori Transportasi dengan status Siap. |
| AC-86 (F1) | Diberikan file mutasi dengan kolom Debit dan Kredit, maka Debit menjadi pengeluaran dan Kredit menjadi pemasukan. |
| AC-87 (F1) | Ketika user mengoreksi kategori satu baris dan memilih "Selalu", maka aturan baru tersimpan dan dipakai di impor berikutnya. |
| AC-88 (F1) | Baris tanpa kategori yang cocok berstatus "Perlu dicek" dengan kategori "Belum dikategorikan", dan tetap bisa diimpor. |
| AC-89 (F1) | Wallet tujuan menentukan workspace: kategori yang bisa dipilih di pratinjau hanya kategori workspace wallet itu. |

### Budget, Berulang, Target
| ID | Kriteria |
|---|---|
| AC-90 (F3) | Diberikan budget Makanan Rp2jt, ketika pengeluaran mencapai Rp1,6jt, maka muncul notifikasi 80%. |
| AC-91 (F3) | Transaksi berulang bulanan tanggal 31 dibuat tanggal 28/29 di Februari dan tidak pernah dobel. |
| AC-92 (F3) | Progres target = saldo wallet penampung ÷ target × 100%, maksimal tampil 100%. |

### AI (Fase 4)
| ID | Kriteria |
|---|---|
| AC-100 (F4) | Ketika struk diunggah, maka dalam ≤ 15 detik form terisi sebagai draft (toko, tanggal, total) dan **tidak** tersimpan sebelum user menekan Simpan. |
| AC-101 (F4) | Jika AI gagal membaca, maka muncul pesan dan form tetap bisa diisi manual. |
| AC-102 (F4) | Ketika ditanya "pengeluaran saya bulan ini", maka jawaban AI sama persis dengan angka dashboard dan menampilkan sumber datanya. |
| AC-103 (F4) | Ketika ditanya data yang tidak ada, maka AI menjawab data tidak tersedia, tanpa mengarang angka. |
| AC-104 (F4) | AI tidak pernah dapat mengakses data workspace yang tidak diizinkan untuk user itu. |

### Audit & Data
| ID | Kriteria |
|---|---|
| AC-110 (F1) | Setiap create/update/delete transaksi, wallet, kategori tercatat di audit log dengan user, waktu, data sebelum dan sesudah. |
| AC-111 (F1) | Rekonsiliasi harian menemukan 0 selisih antara saldo cache dan Σ ledger. |
| AC-112 (F1) | Transaksi di Sampah lebih dari 30 hari dihapus dari tampilan Sampah, tetapi jejaknya tetap di audit log. |

---

## 13. Keputusan Produk (Disetujui)

Semua rekomendasi di bawah **disetujui pada 3 Desember 2026** dan menjadi pegangan development. Kalau nanti ingin diubah, ubah tabel ini dulu.

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Nama produk final? | **Kasfolio**, segera beli domain .com dan .id |
| 1b | Cara input massal di MVP? | **Impor Excel/CSV tanpa AI**, kategori via aturan kata kunci. Scan struk AI di Fase 4 |
| 2 | Gratis atau berbayar? | Gratis untuk pribadi + 1 usaha; berbayar untuk banyak usaha, tim, dan AI |
| 3 | Satu user boleh punya berapa workspace usaha? | Tidak dibatasi di database; dibatasi lewat paket langganan |
| 4 | Basis kas atau akrual untuk laporan usaha? | **Basis kas** dulu (lebih mudah untuk UMKM) |
| 5 | Perlu multi-mata-uang? | Tidak di MVP; kolom sudah disiapkan |
| 6 | Perlu stok barang / kasir (POS)? | **Tidak.** Itu produk berbeda. Bisa integrasi/impor nanti |
| 7 | Kartu kredit diperlakukan bagaimana? | Wallet jenis "Kartu Kredit" dengan saldo negatif = tagihan; bayar tagihan = transfer dari rekening |
| 8 | Aplikasi native (Play Store) perlu? | Tidak dulu. **PWA** cukup untuk Fase 1–3 |
| 9 | Data disimpan di mana? | Pilih region server terdekat (Singapura). Cek kebutuhan UU Pelindungan Data Pribadi untuk kebijakan privasi |
| 10 | Bahasa aplikasi? | Bahasa Indonesia dulu, siapkan struktur teks agar bisa ditambah Inggris |

---

## 14. Kamus Istilah

| Istilah | Arti sederhana |
|---|---|
| **Workspace** | "Buku" keuangan terpisah: Pribadi atau satu usaha |
| **Wallet** | Tempat uang berada: rekening, cash, e-wallet |
| **Ledger** | Daftar semua transaksi yang menjadi sumber kebenaran saldo |
| **Omzet** | Total uang dari penjualan, sebelum dikurangi biaya |
| **HPP** | Harga Pokok Penjualan: biaya bahan/barang yang dijual |
| **Laba kotor** | Omzet − HPP |
| **Laba bersih** | Laba kotor − biaya operasional − pajak (± pendapatan/beban lain) |
| **Modal disetor** | Uang pemilik yang dimasukkan ke usaha, bukan pendapatan |
| **Prive** | Uang usaha yang diambil pemilik untuk keperluan pribadi, bukan biaya usaha |
| **Basis kas** | Transaksi dicatat saat uang benar-benar masuk/keluar |
| **Soft delete** | Data ditandai terhapus, tidak benar-benar hilang |
| **Atomik** | Sekumpulan perubahan yang berhasil semua atau gagal semua |
| **RLS (Row Level Security)** | Aturan di database yang membatasi baris mana yang boleh dilihat user |
| **OCR** | Teknologi membaca teks dari gambar (misal struk) |
| **CSV** | File tabel sederhana, bisa dibuat dari Excel/Google Sheets |
| **PWA** | Website yang bisa dipasang di HP seperti aplikasi |
| **MVP** | Versi pertama yang paling minimal tapi sudah berguna |

---

*Dokumen ini adalah rancangan. Belum ada kode, database, atau project yang dibuat atau diubah.*
