# Rancangan GitHub untuk Kasfolio

> **Status:** rancangan, belum dijalankan. Belum ada `git init`, belum ada repo di GitHub, belum ada coding.
> **Tanggal:** 3 Desember 2026
> **Untuk siapa:** kamu yang baru mulai pakai Git dan GitHub. Semua istilah dijelaskan dari dasar.
> **Dokumen terkait:** [Kasfolio-Blueprint.md](./Kasfolio-Blueprint.md) (rancangan aplikasi lengkap).

---

## Daftar Isi

1. [Kenalan dulu: Git, GitHub, repo, commit](#1-kenalan-dulu-git-github-repo-commit)
2. [Nama repo dan pengaturannya](#2-nama-repo-dan-pengaturannya)
3. [Struktur folder project](#3-struktur-folder-project)
4. [Strategi branch: main, develop, feature](#4-strategi-branch-main-develop-feature)
5. [Konvensi pesan commit](#5-konvensi-pesan-commit)
6. [Issue dan Pull Request (PR)](#6-issue-dan-pull-request-pr)
7. [Template issue dan PR](#7-template-issue-dan-pr)
8. [Label](#8-label)
9. [Milestone per fase roadmap](#9-milestone-per-fase-roadmap)
10. [.gitignore dan README awal](#10-gitignore-dan-readme-awal)
11. [Aturan keamanan: jangan pernah commit rahasia](#11-aturan-keamanan-jangan-pernah-commit-rahasia)
12. [Langkah dari nol sampai repo jadi (dijalankan nanti setelah disetujui)](#12-langkah-dari-nol-sampai-repo-jadi)
13. [Rutinitas harian](#13-rutinitas-harian)
14. [Kalau ada masalah](#14-kalau-ada-masalah)
15. [Yang perlu kamu setujui](#15-yang-perlu-kamu-setujui)

---

## 1. Kenalan dulu: Git, GitHub, repo, commit

Bayangkan kamu sedang menulis skripsi dan menyimpan file `skripsi_final.docx`, `skripsi_final2.docx`, `skripsi_final_BENERAN.docx`. Git menyelesaikan masalah itu.

| Istilah | Artinya (bahasa sederhana) | Analogi |
|---|---|---|
| **Git** | Program di laptop yang mencatat setiap perubahan file di folder project | "Riwayat versi" otomatis |
| **GitHub** | Situs web tempat menyimpan salinan project Git di internet | Google Drive khusus kode |
| **Repository (repo)** | Satu folder project yang dipantau Git | Satu map berisi semua dokumen project |
| **Commit** | Satu "titik simpan" dengan catatan apa yang berubah | Save game |
| **Branch** | Jalur kerja terpisah, supaya eksperimen tidak merusak versi utama | Fotokopi draf untuk dicoret-coret |
| **Merge** | Menggabungkan hasil kerja di satu branch ke branch lain | Memindahkan coretan yang sudah oke ke naskah utama |
| **Push** | Mengirim commit dari laptop ke GitHub | Upload |
| **Pull** | Mengambil perubahan terbaru dari GitHub ke laptop | Download pembaruan |
| **Clone** | Menyalin repo dari GitHub ke laptop pertama kali | Download seluruh map |
| **Issue** | Catatan tugas, ide, atau bug di GitHub | Kartu to-do |
| **Pull Request (PR)** | Permintaan menggabungkan branch, sekaligus tempat mengecek perubahan sebelum digabung | Pengajuan "tolong cek dulu sebelum masuk naskah utama" |

**Kenapa perlu ini walau kerja sendiri?**
- Bisa kembali ke versi kemarin kalau ada yang rusak.
- Ada cadangan di internet kalau laptop hilang atau rusak.
- Vercel (hosting yang dipilih di blueprint) bisa **deploy otomatis dari GitHub**.
- Riwayat kerja rapi, enak dilihat lagi berbulan-bulan kemudian.

**Alat yang disarankan untuk pemula:**
- **Git for Windows** (programnya).
- **GitHub Desktop** (aplikasi dengan tombol, tanpa perlu hafal perintah). Bagus untuk mulai.
- **VS Code** (editor kode, sudah ada tombol Git bawaan).

Di dokumen ini setiap langkah diberi dua cara: lewat **GitHub Desktop** (klik-klik) dan lewat **perintah terminal** (untuk belajar). Pilih salah satu.

---

## 2. Nama repo dan pengaturannya

| Pengaturan | Usulan | Alasan |
|---|---|---|
| Nama repo | **`kasfolio`** | Singkat, huruf kecil, sama dengan nama produk |
| Deskripsi | "Aplikasi pencatatan keuangan pribadi dan usaha (UMKM), mobile-first" | Muncul di halaman repo |
| Visibilitas | **Private** | Kode aplikasi bisnis sebaiknya tidak terbuka untuk umum. Bisa diubah nanti |
| Branch utama | `main` | Standar GitHub sekarang |
| Lisensi | Tidak dipasang dulu | Repo private tidak butuh lisensi. Kalau nanti dibuat publik, putuskan lisensinya saat itu |

Kenapa nama repo bukan "Project kasfolio"? Nama repo sebaiknya **tanpa spasi dan huruf kecil** (`kasfolio`), karena spasi menyulitkan di terminal dan URL. Folder di laptop tetap boleh bernama `D:\YUDHA\Project kasfolio`.

---

## 3. Struktur folder project

"Monorepo" artinya **satu repo berisi semua bagian project**: kode aplikasi, migrasi database, dan dokumen. Untuk Kasfolio cukup satu aplikasi Next.js (blueprint memilih "monolit dulu"), jadi kita **tidak** memakai struktur `apps/` dan `packages/` yang biasa dipakai project besar. Lebih sederhana, dan Vercel langsung mengenalinya tanpa pengaturan tambahan.

```
Project kasfolio/                  ← folder di D:\YUDHA (nanti jadi repo "kasfolio")
├── .github/                       ← pengaturan khusus GitHub
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug.md                 ← template laporan bug
│   │   ├── fitur.md               ← template permintaan fitur
│   │   └── config.yml
│   └── pull_request_template.md   ← template PR
├── docs/                          ← semua dokumen rancangan
│   ├── Kasfolio-Blueprint.md      ← rancangan aplikasi (sudah ada)
│   ├── GITHUB-PLAN.md             ← dokumen ini
│   └── desain/                    ← logo, mockup, aset desain (nanti)
├── supabase/                      ← urusan database (Fase 1)
│   ├── migrations/                ← file SQL pembuat tabel, urut berdasarkan tanggal
│   └── seed.sql                   ← data awal (kategori default)
├── public/                        ← gambar, ikon PWA, favicon
├── src/                           ← kode aplikasi Next.js
│   ├── app/                       ← halaman (dashboard, wallet, transaksi, ...)
│   ├── components/                ← komponen tampilan (tombol, kartu, form)
│   ├── lib/                       ← fungsi bantu (format rupiah, koneksi Supabase)
│   ├── features/                  ← logika per modul: wallets, transactions, import, ...
│   └── types/                     ← definisi tipe data TypeScript
├── tests/                         ← pengujian otomatis
├── .env.example                   ← CONTOH variabel rahasia, tanpa nilai asli (boleh di-commit)
├── .env.local                     ← nilai rahasia ASLI (TIDAK BOLEH di-commit)
├── .gitignore                     ← daftar file yang diabaikan Git
├── package.json                   ← daftar library (dibuat otomatis saat setup Next.js)
└── README.md                      ← halaman depan repo
```

Catatan: folder `src/`, `public/`, `supabase/`, `tests/`, dan `package.json` **baru dibuat saat mulai coding** (Fase 1). Sekarang yang sudah ada hanya `docs/`, `README.md`, dan `.gitignore`.

---

## 4. Strategi branch: main, develop, feature

```mermaid
gitGraph
    commit id: "awal"
    branch develop
    checkout develop
    commit id: "setup project"
    branch feature/wallet-crud
    checkout feature/wallet-crud
    commit id: "form wallet"
    commit id: "arsip wallet"
    checkout develop
    merge feature/wallet-crud
    branch feature/impor-csv
    checkout feature/impor-csv
    commit id: "upload file"
    checkout develop
    merge feature/impor-csv
    checkout main
    merge develop tag: "v0.1.0"
```

| Branch | Isinya | Siapa boleh mengubah | Terhubung ke |
|---|---|---|---|
| **`main`** | Versi **stabil** yang dipakai user sungguhan | Hanya lewat PR dari `develop` (atau `hotfix/`) | Vercel **Production** (kasfolio.com nanti) |
| **`develop`** | Kumpulan fitur yang sudah selesai tapi belum dirilis | Hanya lewat PR dari `feature/` atau `fix/` | Vercel **Preview** (link uji coba) |
| **`feature/...`** | Satu fitur yang sedang dikerjakan | Bebas, ini ruang kerja kamu | Vercel Preview per PR |
| **`fix/...`** | Perbaikan bug yang ditemukan di `develop` | Bebas | — |
| **`hotfix/...`** | Perbaikan darurat untuk bug di `main` | Bebas, lalu digabung ke `main` **dan** `develop` | — |

**Aturan penamaan branch:** huruf kecil, kata dipisah tanda minus, diawali jenisnya.

| Contoh baik | Contoh buruk |
|---|---|
| `feature/wallet-crud` | `Fitur Baru` |
| `feature/impor-csv` | `coba2` |
| `fix/saldo-minus-salah` | `fix` |
| `hotfix/login-gagal` | `andi-branch` |

**Alur kerja satu fitur (contoh: membuat halaman wallet):**

1. Pastikan berada di `develop` dan sudah ambil versi terbaru (pull).
2. Buat branch baru `feature/wallet-crud` dari `develop`.
3. Coding, lalu commit sedikit-sedikit (misal tiap selesai satu bagian kecil).
4. Push branch ke GitHub.
5. Buka PR: `feature/wallet-crud` → `develop`. Isi template PR, cek preview Vercel.
6. Kalau semua oke, merge PR. Hapus branch fitur (GitHub menyediakan tombolnya).
7. Setelah beberapa fitur terkumpul dan sudah dites di preview, buka PR `develop` → `main` untuk rilis, lalu beri tag versi (misal `v0.1.0`).

**Jujur soal tingkat kerumitan:** untuk satu orang, alur `main` + `develop` + `feature` sedikit lebih banyak langkah dibanding cukup `main` + `feature`. Keuntungannya: `main` (yang dipakai user) selalu aman, dan kamu punya tempat uji coba (`develop`). Ini kebiasaan yang baik kalau nanti ada anggota tim. Kalau terasa berat di awal, boleh mulai hanya dengan `main` + `feature/` dan menambah `develop` saat aplikasi mulai dipakai orang lain.

**Proteksi branch** (diatur di GitHub: Settings → Branches / Rules):
- `main` dan `develop`: wajib lewat PR, tidak boleh push langsung, tidak boleh dihapus, tidak boleh force push.
- Setelah ada pengecekan otomatis (lint, test) di Fase 1: wajib lulus sebelum merge.

Catatan: fitur proteksi branch di repo **private** mungkin membutuhkan paket GitHub tertentu. Kalau tidak tersedia di akun gratis, aturan di atas tetap dijalankan sebagai **kebiasaan** (disiplin diri), atau repo bisa dibuat publik. Ini dicek saat repo dibuat.

**Versi rilis** memakai format `vMAYOR.MINOR.PATCH`:
- `v0.x.x` selama Fase 1 belum selesai (masih tahap awal).
- `v1.0.0` saat MVP (Fase 1) lulus semua Acceptance Criteria F1.
- Naik MINOR (`v1.1.0`) untuk fitur baru, naik PATCH (`v1.1.1`) untuk perbaikan bug.

---

## 5. Konvensi pesan commit

Pesan commit = catatan singkat "apa yang berubah". Kita pakai format **Conventional Commits** yang banyak dipakai orang:

```
<jenis>(<bagian>): <ringkasan singkat>
```

| Jenis | Kapan dipakai | Contoh |
|---|---|---|
| `feat` | Fitur baru | `feat(wallet): tambah form buat wallet` |
| `fix` | Perbaikan bug | `fix(transaksi): saldo tidak update setelah hapus` |
| `docs` | Hanya dokumen | `docs: perbarui roadmap fase 2` |
| `style` | Format kode, tanpa ubah logika | `style: rapikan indentasi` |
| `refactor` | Merapikan kode tanpa ubah perilaku | `refactor(impor): pecah fungsi cocokkan kategori` |
| `test` | Menambah atau memperbaiki test | `test(transfer): uji transfer antar-wallet` |
| `chore` | Urusan perawatan (update library, konfigurasi) | `chore: update next.js` |
| `db` | Perubahan struktur database / migrasi | `db: tambah tabel import_batches` |

**Bagian (scope)** yang dipakai, mengikuti modul di blueprint: `auth`, `workspace`, `wallet`, `transaksi`, `transfer`, `kategori`, `impor`, `dashboard`, `laporan`, `usaha`, `tim`, `budget`, `ai`, `pwa`.

**Aturan:**
- Ringkasan maksimal sekitar 70 karakter, huruf kecil di awal, tanpa titik di akhir.
- Satu commit = satu perubahan yang masuk akal. Jangan campur "tambah wallet + perbaiki login + ganti warna" dalam satu commit.
- Kalau commit menyelesaikan issue, tulis di baris bawah: `Closes #12` (otomatis menutup issue nomor 12 saat masuk ke branch utama).

Contoh lengkap:
```
feat(impor): deteksi baris duplikat saat pratinjau

Bandingkan tanggal, nominal, dan deskripsi dengan transaksi yang sudah ada.
Baris yang mirip ditandai kuning dan tidak dicentang otomatis.

Closes #34
```

---

## 6. Issue dan Pull Request (PR)

**Issue** = kartu tugas. Setiap pekerjaan sebaiknya punya issue dulu, supaya:
- Tahu apa yang mau dikerjakan dan kenapa.
- Bisa dikelompokkan per fase (milestone) dan per jenis (label).
- Ada riwayat diskusi.

**Pull Request** = pengajuan penggabungan. Walau kerja sendiri, PR berguna sebagai **momen berhenti dan mengecek ulang**: apakah sudah dites di HP? Apakah ada file rahasia yang ikut? Apakah angka saldo masih benar?

**Hubungan keduanya:**
```
Issue #12 "Buat halaman daftar wallet"
   └── branch feature/wallet-list
         └── PR "feat(wallet): halaman daftar wallet" (tulis "Closes #12")
               └── merge → issue #12 tertutup otomatis
```

**Papan tugas (GitHub Projects):** opsional, tapi enak dipakai. Buat papan dengan kolom **Belum Mulai → Dikerjakan → Review → Selesai**, lalu masukkan semua issue. Mirip Trello, tapi menempel ke repo.

---

## 7. Template issue dan PR

Template = formulir isian otomatis saat membuat issue atau PR. File-file ini disimpan di folder `.github/` dan **baru dibuat saat repo disetujui**. Isinya:

### 7.1 `.github/ISSUE_TEMPLATE/bug.md`

```markdown
---
name: Laporan bug
about: Ada yang tidak berjalan sebagaimana mestinya
title: "[Bug] "
labels: ["tipe: bug", "status: perlu dicek"]
---

## Apa yang terjadi?
<!-- Jelaskan singkat. Contoh: saldo wallet BCA jadi minus setelah menghapus transaksi -->

## Langkah untuk mengulang
1. Buka halaman ...
2. Klik ...
3. Lihat ...

## Yang seharusnya terjadi
<!-- Contoh: saldo kembali seperti sebelum transaksi dibuat -->

## Bukti
<!-- Tempel screenshot. JANGAN tampilkan data keuangan asli, password, atau token -->

## Perangkat
- HP / Laptop:
- Browser:
- Versi aplikasi / tanggal:
```

### 7.2 `.github/ISSUE_TEMPLATE/fitur.md`

```markdown
---
name: Permintaan fitur
about: Usul fitur baru atau perubahan
title: "[Fitur] "
labels: ["tipe: fitur", "status: perlu dicek"]
---

## Masalah yang ingin diselesaikan
<!-- Contoh: saya harus ketik satu-satu 200 transaksi dari mutasi rekening -->

## Usulan solusi
<!-- Contoh: impor file CSV mutasi -->

## Bagian blueprint terkait
<!-- Contoh: Blueprint 2.4, C.10, Acceptance Criteria "Impor Bulk" -->

## Kriteria selesai
- [ ] ...
- [ ] ...

## Fase
<!-- Fase 1 / 2 / 3 / 4 -->
```

### 7.3 `.github/ISSUE_TEMPLATE/config.yml`

```yaml
blank_issues_enabled: true
```

### 7.4 `.github/pull_request_template.md`

```markdown
## Ringkasan
<!-- Apa yang berubah, dalam 1-3 kalimat -->

Closes #

## Jenis perubahan
- [ ] Fitur baru (feat)
- [ ] Perbaikan bug (fix)
- [ ] Database / migrasi (db)
- [ ] Dokumen (docs)
- [ ] Lainnya:

## Cara mengetes
1.
2.

## Screenshot (kalau ada perubahan tampilan)
<!-- Tampilan HP dan laptop. Pakai data contoh, bukan data asli -->

## Checklist sebelum merge
- [ ] Sudah dicoba di tampilan HP (mobile-first)
- [ ] Tidak ada file `.env`, password, API key, atau token yang ikut ter-commit
- [ ] Perhitungan uang memakai bilangan bulat (BIGINT), bukan desimal/float
- [ ] Saldo tetap dihitung dari transaksi (ledger), tidak diketik manual
- [ ] Kalau mengubah tabel: ada file migrasi baru di `supabase/migrations/` dan aturan RLS-nya
- [ ] Data user lain tidak bisa terlihat (cek RLS)
- [ ] Sesuai Acceptance Criteria di blueprint
- [ ] Lint dan test lulus
```

Checklist PR di atas sengaja memasukkan prinsip penting dari blueprint (ledger, BIGINT, RLS), supaya tidak terlupa saat coding.

---

## 8. Label

Label = tanda warna di issue/PR untuk memudahkan penyaringan. Usulan (dibuat manual sekali di GitHub: tab Issues → Labels):

**Tipe**

| Label | Warna | Untuk |
|---|---|---|
| `tipe: fitur` | hijau `#2DA44E` | Fitur baru |
| `tipe: bug` | merah `#D1242F` | Ada yang rusak |
| `tipe: perbaikan` | biru muda `#54AEFF` | Penyempurnaan fitur yang sudah ada |
| `tipe: dokumen` | abu `#8C959F` | Dokumen saja |
| `tipe: database` | ungu `#8250DF` | Tabel, migrasi, RLS |
| `tipe: keamanan` | merah tua `#82071E` | Celah atau aturan keamanan |
| `tipe: perawatan` | kuning `#D4A72C` | Update library, konfigurasi |

**Modul** (warna seragam, misal biru `#0969DA`): `modul: auth`, `modul: workspace`, `modul: wallet`, `modul: transaksi`, `modul: kategori`, `modul: impor`, `modul: dashboard`, `modul: laporan`, `modul: usaha`, `modul: tim`, `modul: budget`, `modul: ai`, `modul: pwa`

**Prioritas**

| Label | Warna | Artinya |
|---|---|---|
| `prioritas: tinggi` | merah `#CF222E` | Kerjakan dulu, menghalangi hal lain |
| `prioritas: sedang` | oranye `#FB8F44` | Normal |
| `prioritas: rendah` | abu `#AFB8C1` | Boleh nanti |

**Status**

| Label | Warna | Artinya |
|---|---|---|
| `status: perlu dicek` | kuning `#FFF8C5` | Baru masuk, belum diputuskan |
| `status: terhambat` | hitam `#24292F` | Menunggu sesuatu |
| `status: siap dikerjakan` | hijau muda `#ABF2BC` | Jelas dan siap dikerjakan |
| `pemula` | biru `#7057FF` | Tugas kecil, cocok untuk latihan |

---

## 9. Milestone per fase roadmap

Milestone = kelompok issue dengan target selesai. Satu milestone per fase dari Blueprint bagian H. Tanggal target diisi saat mulai, berdasarkan perkiraan durasi.

| Milestone | Perkiraan durasi | Selesai jika | Rilis |
|---|---|---|---|
| **Fase 0 — Persiapan** | 1 minggu | Repo jadi, Next.js + Supabase terpasang, deploy pertama ke Vercel berhasil | `v0.1.0` |
| **Fase 1 — MVP Inti + Impor Excel** | 8–12 minggu | Semua Acceptance Criteria bertanda F1 lulus | `v1.0.0` |
| **Fase 2 — Usaha + Tim** | 4–6 minggu | Workspace usaha, transfer pribadi↔usaha, hutang piutang, role tim | `v1.1.0` |
| **Fase 3 — Laporan + Perencanaan** | 4–6 minggu | Laporan lengkap, ekspor, budget, transaksi berulang, target | `v1.2.0` |
| **Fase 4 — AI + Otomasi** | 4–8 minggu | Scan struk, input kalimat, asisten tanya-jawab (selalu draft) | `v1.3.0` |

**Contoh issue awal di milestone Fase 0 dan Fase 1** (diambil dari roadmap blueprint):

Fase 0
- Setup project Next.js + TypeScript + Tailwind + shadcn/ui
- Buat project Supabase (region Singapura) dan isi `.env.local`
- Hubungkan repo ke Vercel, deploy halaman "Hello Kasfolio"
- Pasang lint, format, dan pengecekan otomatis di GitHub

Fase 1
- Auth: daftar, login, logout, reset password, verifikasi email
- Migrasi tabel inti: users, workspaces, workspace_members, wallets, categories, transactions, transfers, attachments, tags, audit_logs
- Workspace Pribadi otomatis + kategori default
- Wallet: buat, ubah, arsip, saldo awal
- Transaksi: income, expense, transfer, adjustment; edit; hapus ke sampah
- Kategori custom + subkategori
- Upload bukti transaksi (foto/PDF)
- Dashboard dasar
- Cari & filter transaksi
- Impor Excel/CSV: template, pemetaan kolom, aturan kata kunci, pratinjau, deteksi duplikat, batalkan impor
- PWA (Add to Home Screen)
- RLS untuk semua tabel + audit log

---

## 10. .gitignore dan README awal

### 10.1 `.gitignore`

`.gitignore` = daftar file/folder yang **tidak boleh ikut** ke Git. File ini **sudah dibuat** di folder project. Bagian terpentingnya:

```gitignore
# Rahasia (JANGAN PERNAH di-commit)
.env
.env.*
!.env.example

# Library hasil install (besar, bisa dipasang ulang dengan npm install)
node_modules/

# Hasil build Next.js
.next/
out/
build/

# Vercel dan Supabase lokal
.vercel/
supabase/.temp/
supabase/.branches/

# File sistem dan editor
.DS_Store
Thumbs.db
desktop.ini
.vscode/*
!.vscode/extensions.json

# Log dan data uji
*.log
coverage/

# Data keuangan asli untuk uji impor (simpan di luar repo)
data-pribadi/
*.xlsx
*.csv
!docs/**/*.csv
!public/templates/*.xlsx
!public/templates/*.csv
```

Penjelasan baris yang mungkin membingungkan:
- `!` di depan artinya "**kecuali** ini". Jadi `.env.*` diabaikan, **kecuali** `.env.example`.
- `*.xlsx` dan `*.csv` diabaikan supaya **mutasi rekening asli** yang kamu pakai untuk mencoba fitur impor tidak ikut ter-upload. Template resmi Kasfolio disimpan di `public/templates/` dan tetap ikut.

### 10.2 `README.md`

README = halaman depan repo, yang pertama terlihat saat membuka repo di GitHub. File ini **sudah dibuat** di folder project, berisi: penjelasan singkat Kasfolio, status saat ini, rencana tech stack, struktur folder, link ke dokumen, dan cara menjalankan (diisi saat coding dimulai).

---

## 11. Aturan keamanan: jangan pernah commit rahasia

Aplikasi keuangan menyimpan data sensitif. Kebocoran kunci rahasia bisa membuat orang lain membaca atau menghapus seluruh database.

**Apa itu "rahasia"?**

| Contoh | Boleh di-commit? |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` (alamat project) | Aman, tapi tetap simpan di `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (kunci publik, dilindungi RLS) | Aman dilihat browser, tetap simpan di `.env.local` |
| `SUPABASE_SERVICE_ROLE_KEY` (kunci admin, **melewati RLS**) | **TIDAK. Sangat berbahaya** |
| Password database | **TIDAK** |
| API key Claude / Google Vision (Fase 4) | **TIDAK** (bisa dipakai orang lain dan kamu yang membayar) |
| File mutasi rekening / data keuangan asli | **TIDAK** |

**Aturan wajib:**
1. Semua rahasia disimpan di file **`.env.local`** di laptop. File ini sudah masuk `.gitignore`.
2. Repo hanya berisi **`.env.example`**: nama-nama variabelnya saja, tanpa nilai. Contoh:
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   ```
3. Rahasia untuk server produksi diisi di **dashboard Vercel** (Settings → Environment Variables), bukan di kode.
4. **Jangan** menempel rahasia di issue, PR, komentar, atau screenshot.
5. Sebelum setiap commit, lihat daftar file yang akan masuk (di GitHub Desktop terlihat jelas di panel kiri). Kalau ada `.env`, **batalkan centangnya**.
6. Nyalakan fitur keamanan GitHub (Settings → Code security): **Secret scanning** dan **Push protection** (menolak push yang berisi kunci rahasia, kalau tersedia untuk akunmu), serta **Dependabot alerts** (peringatan library yang punya celah).
7. Akun GitHub wajib memakai **verifikasi dua langkah (2FA)**.
8. Data contoh untuk test dan screenshot memakai **data palsu**, bukan rekening asli.

**Kalau rahasia terlanjur ter-push:**
1. **Anggap sudah bocor**, walau langsung dihapus. Riwayat Git menyimpannya, dan bot di internet memindai GitHub terus-menerus.
2. Segera **ganti/cabut kuncinya** di dashboard Supabase (atau layanan terkait). Ini langkah paling penting.
3. Baru kemudian bersihkan dari riwayat repo (minta bantuan, karena langkahnya teknis).

---

## 12. Langkah dari nol sampai repo jadi

> **Belum dijalankan.** Ini urutan yang akan dikerjakan **setelah kamu setuju**. Bisa kamu kerjakan sendiri sambil belajar, atau minta Claude memandu langkah demi langkah.

### Langkah 1 — Siapkan akun dan alat (sekali saja)
1. Buat akun di **github.com** (kalau belum). Aktifkan 2FA: foto profil → Settings → Password and authentication.
2. Install **Git for Windows** dari git-scm.com (pilihan default saat install sudah cukup).
3. Install **GitHub Desktop** dari desktop.github.com, lalu login dengan akun GitHub.
4. Kenalkan dirimu ke Git (sekali saja). Di GitHub Desktop: File → Options → Git, isi nama dan email. Lewat terminal:
   ```bash
   git config --global user.name "Nama Kamu"
   git config --global user.email "email-yang-dipakai-di-github@contoh.com"
   ```
   Tips: di GitHub (Settings → Emails) ada opsi email privat `...@users.noreply.github.com` supaya email asli tidak terlihat di riwayat commit.

### Langkah 2 — Jadikan folder ini repo Git
- **GitHub Desktop:** File → Add local repository → pilih `D:\YUDHA\Project kasfolio`. Karena belum jadi repo, akan muncul tawaran "create a repository" → klik. Isi nama `kasfolio`, **jangan** centang pembuatan README/.gitignore (sudah ada).
- **Terminal** (buka di folder project):
  ```bash
  git init -b main
  ```

### Langkah 3 — Commit pertama
1. Cek daftar file yang akan masuk: harus hanya `README.md`, `.gitignore`, dan `docs/...`. Tidak ada `.env`.
2. Tulis pesan `docs: rancangan awal kasfolio` lalu commit.
   ```bash
   git status
   git add .
   git commit -m "docs: rancangan awal kasfolio"
   ```

### Langkah 4 — Buat repo di GitHub dan upload
- **GitHub Desktop:** klik **Publish repository** → nama `kasfolio` → **centang "Keep this code private"** → Publish.
- **Terminal:** buat repo kosong di github.com (tombol **New**, nama `kasfolio`, pilih **Private**, jangan tambah README), lalu:
  ```bash
  git remote add origin https://github.com/USERNAME/kasfolio.git
  git push -u origin main
  ```

### Langkah 5 — Buat branch develop
```bash
git checkout -b develop
git push -u origin develop
```
(GitHub Desktop: tombol **Current branch** → **New branch** → `develop` → Publish branch.)

### Langkah 6 — Rapikan pengaturan di github.com
1. Settings → General: matikan Wiki kalau tidak dipakai; aktifkan "Automatically delete head branches" (branch fitur terhapus otomatis setelah merge).
2. Settings → Branches / Rules: proteksi `main` dan `develop` (lihat bagian 4).
3. Settings → Code security: nyalakan Dependabot alerts, Secret scanning, Push protection.
4. Issues → Labels: buat label dari bagian 8 (hapus label bawaan yang tidak dipakai).
5. Issues → Milestones: buat 5 milestone dari bagian 9.
6. Tambahkan folder `.github/` berisi template dari bagian 7 (lewat branch + PR, sebagai latihan PR pertama).

### Langkah 7 — Issue pertama
Masukkan issue Fase 0 dari bagian 9, beri label dan milestone. Setelah itu repo siap, dan coding Fase 0 bisa dimulai (dengan persetujuanmu).

---

## 13. Rutinitas harian

```
Pagi / mulai kerja
  1. Pindah ke develop, Pull (ambil versi terbaru)
  2. Pilih issue, buat branch feature/nama-fitur

Selama kerja
  3. Commit setiap selesai satu bagian kecil (pesan sesuai bagian 5)
  4. Push minimal sekali sehari (cadangan di internet)

Fitur selesai
  5. Buka PR ke develop, isi template, cek preview Vercel di HP
  6. Merge, hapus branch fitur

Rilis (misal tiap 1–2 minggu)
  7. PR develop → main, beri tag versi
```

Perintah terminal yang paling sering dipakai:

| Perintah | Gunanya |
|---|---|
| `git status` | Lihat file apa saja yang berubah |
| `git pull` | Ambil versi terbaru dari GitHub |
| `git checkout -b feature/nama` | Buat dan pindah ke branch baru |
| `git checkout develop` | Pindah ke branch develop |
| `git add .` | Siapkan semua perubahan untuk commit |
| `git commit -m "feat(wallet): ..."` | Simpan titik perubahan |
| `git push` | Upload ke GitHub |
| `git log --oneline` | Lihat riwayat commit singkat |

---

## 14. Kalau ada masalah

| Masalah | Penyebab umum | Solusi |
|---|---|---|
| "rejected" saat push | Ada perubahan di GitHub yang belum diambil | `git pull` dulu, lalu push lagi |
| "merge conflict" | File yang sama diubah di dua branch | Buka file di VS Code, pilih bagian yang dipakai (tombol "Accept Current/Incoming"), simpan, commit |
| Salah tulis pesan commit (belum di-push) | — | GitHub Desktop: klik kanan commit → Amend. Terminal: `git commit --amend` |
| Terlanjur commit file `.env` | Lupa cek | **Ganti kuncinya**, lalu lihat bagian 11 |
| Ingin membatalkan perubahan file yang belum di-commit | — | GitHub Desktop: klik kanan file → Discard changes |
| Bingung sedang di branch mana | — | `git status` (baris pertama) atau lihat tombol "Current branch" di GitHub Desktop |

Aturan emas: **jangan pakai perintah yang mengandung `--force` atau `reset --hard`** sebelum paham betul akibatnya. Perintah itu bisa menghapus pekerjaan. Kalau ragu, tanya dulu.

---

## 15. Yang perlu kamu setujui

| # | Keputusan | Usulan |
|---|---|---|
| 1 | Nama repo | `kasfolio` |
| 2 | Visibilitas | Private |
| 3 | Strategi branch | `main` + `develop` + `feature/` (boleh mulai tanpa `develop` kalau terasa berat) |
| 4 | Alat | GitHub Desktop untuk mulai, terminal sambil belajar |
| 5 | Kapan mulai | Setelah setuju, jalankan Langkah 1–7 di bagian 12 |

Kalau semuanya oke, langkah berikutnya: menjalankan bagian 12 bersama-sama, lalu masuk Fase 0 (setup Next.js + Supabase + Vercel).
