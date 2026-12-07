# Kasfolio — Test Case Fase 2 (Positif dan Negatif)

> Dibuat **sebelum coding** fase 2, sebagai pegangan: fitur dianggap benar kalau semua test di sini lulus.
> Sumber: Blueprint bagian F.4–F.9, F.13, H (Fase 2), dan I (Acceptance Criteria bertanda F2).
> Tanggal: 6 Desember 2026
> Cara membaca sama dengan [TEST-CASES.md](TEST-CASES.md): **P** = positif (harus berhasil), **N** = negatif (harus ditolak dengan rapi), **Mayor** = kalau gagal, angka uang salah atau data bocor.
> **Hasil pengujian:** lihat [HASIL-TEST.md](HASIL-TEST.md).

## Cakupan build fase 2 ini

Dipilih yang paling terasa untuk pemakaian harian:

1. Workspace **Usaha** (buku terpisah) + kategori usaha default dengan kelompok laporan
2. Pemilih konteks **Semua / Pribadi / Usaha** di Beranda
3. Transfer pribadi ↔ usaha dengan jenis: **Setoran modal, Pinjaman pemilik, Prive, Pengembalian pinjaman**
4. **Refund** yang terhubung ke transaksi asli
5. **Ringkasan usaha**: omzet, HPP, biaya, laba rugi sederhana, modal, prive
6. **Hutang piutang** + pembayaran cicilan (bisa di Pribadi maupun Usaha)
7. Halaman **Log aktivitas**

Ditunda ke build berikutnya: **Undang anggota tim + role** (butuh domain & email Resend aktif untuk mengirim undangan sungguhan).

Rumus tambahan fase 2:

```
Pemasukan        = Σ income − Σ refund atas income
Pengeluaran      = Σ expense − Σ refund atas expense
Omzet            = Σ income kategori "Omzet" − refund-nya
Laba kotor       = Omzet − HPP
Laba operasional = Laba kotor − Biaya operasional
Laba bersih      = Laba operasional + Pendapatan lain − Beban lain − Pajak
Margin           = Laba bersih ÷ Omzet × 100%  (Omzet 0 → "—")
Uang pribadi untuk usaha = Σ setoran modal + Σ pinjaman pemilik − Σ prive − Σ pengembalian pinjaman
Hutang usaha ke pemilik  = Σ pinjaman pemilik − Σ pengembalian pinjaman
Sisa hutang/piutang      = nominal − Σ pembayaran yang transaksinya masih aktif
```

---

## 11. Workspace Usaha

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-001 | P | Buat workspace usaha "Warung Kopi" | Workspace tipe usaha dibuat, user jadi Owner, kategori usaha default tersedia (Penjualan=Omzet, Bahan Baku=HPP, Gaji/Sewa=Biaya ops, Pajak=Pajak, Biaya Admin, Belum dikategorikan) | Mayor | H Fase 2 |
| F2-002 | P | Wallet dibuat di workspace usaha | Wallet tampil, saldo masuk total saldo "Semua" | Mayor | AC-71 |
| F2-003 | N | Nama workspace kosong atau > 50 karakter | Ditolak dengan pesan jelas | Minor | G.1 |
| F2-004 | N | Nama workspace usaha yang sudah dimiliki (beda huruf besar/kecil) | Ditolak | Minor | G.1 |
| F2-005 | P | Ubah nama workspace usaha | Nama berubah, tercatat di audit log | Minor | F.12 |
| F2-006 | N | User lain mencoba membaca/mengubah workspace usaha milik user pertama | 404 "tidak ditemukan" | Mayor | AC-05, AC-64 |
| F2-007 | P | Kategori baru di workspace usaha dengan kelompok laporan "HPP" | Tersimpan dengan kelompok HPP; subkategori ikut kelompok induk | Mayor | F.6 |
| F2-008 | N | Kategori pemasukan diberi kelompok "HPP" (kelompok pengeluaran) | Ditolak | Minor | F.6 |

## 12. Pemilih konteks dashboard

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-020 | P | Total "Semua" | = saldo Pribadi + saldo semua Usaha | Mayor | AC-71 |
| F2-021 | P | Konteks "Pribadi" saja | Total, pemasukan, pengeluaran hanya dari wallet Pribadi | Mayor | B.2 |
| F2-022 | P | Transfer Pribadi → Usaha, dilihat dari "Semua" | Pemasukan & pengeluaran tidak berubah, total saldo tetap | Mayor | F.4.5 |
| F2-023 | P | Transfer Pribadi → Usaha, dilihat dari "Usaha" | Tampil sebagai "Transfer masuk dari workspace lain", **bukan** pemasukan | Mayor | F.4.6 |
| F2-024 | N | Konteks berisi ID workspace milik user lain | Diabaikan, tidak ada data yang tampil | Mayor | AC-64 |

## 13. Transfer pribadi ↔ usaha

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-040 | P | Setoran modal Rp2.000.000 Pribadi → Usaha | Omzet usaha tetap, Modal disetor +2jt, Uang pribadi untuk usaha +2jt | Mayor | AC-35 |
| F2-041 | P | Pinjaman pemilik Rp1.000.000 | Hutang usaha ke pemilik = Rp1.000.000 | Mayor | AC-36 |
| F2-042 | P | Prive Rp500.000 Usaha → Pribadi | Biaya operasional & laba usaha tidak berubah; Prive +500rb | Mayor | AC-37 |
| F2-043 | P | Pengembalian pinjaman Rp400.000 | Hutang ke pemilik turun jadi Rp600.000 | Mayor | F.5 |
| F2-044 | N | Pengembalian pinjaman melebihi sisa hutang ke pemilik | Ditolak | Mayor | F.5 |
| F2-045 | N | Setoran modal dari Usaha → Pribadi (arah terbalik) | Ditolak dengan pesan arah yang benar | Mayor | F.5 |
| F2-046 | N | Setoran modal antar 2 wallet di workspace yang sama | Ditolak (setoran modal harus Pribadi → Usaha) | Minor | F.5 |
| F2-047 | P | Hapus transfer pinjaman pemilik | Hutang ke pemilik ikut turun; pulihkan → naik lagi | Mayor | F.12 |
| F2-048 | N | Hapus pinjaman pemilik padahal sebagian sudah dikembalikan sehingga sisa jadi negatif | Ditolak | Mayor | F.5 |
| F2-049 | N | Jenis transfer tidak dikenal | Ditolak | Minor | G.1 |
| F2-050 | P | Ubah jenis transfer dari biasa ke setoran modal | Berhasil, angka modal ikut berubah | Minor | F.5 |

## 14. Refund

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-060 | P | Refund Rp50.000 atas penjualan Rp200.000 (usaha) | Omzet −50rb, biaya tetap, saldo wallet −50rb | Mayor | AC-54 |
| F2-061 | P | Refund Rp30.000 atas pengeluaran Rp100.000 | Pengeluaran −30rb (bukan pemasukan +30rb), saldo +30rb | Mayor | F.7.3 |
| F2-062 | N | Refund melebihi nominal asli | Ditolak | Mayor | AC-55 |
| F2-063 | N | Total beberapa refund melebihi nominal asli | Refund terakhir ditolak | Mayor | F.7.2 |
| F2-064 | N | Refund atas transfer / penyesuaian / saldo awal | Ditolak | Mayor | F.7 |
| F2-065 | N | Refund atas transaksi di Sampah | Ditolak | Minor | F.7 |
| F2-066 | P | Hapus transaksi asli | Refund ikut ke Sampah; pulihkan asli → refund ikut kembali | Mayor | F.7.5 |
| F2-067 | N | Ubah nominal transaksi asli jadi lebih kecil dari total refund | Ditolak | Mayor | F.7.2 |
| F2-068 | N | Refund ke wallet di workspace lain | Ditolak | Mayor | F.10 |
| F2-069 | N | User lain me-refund transaksi user pertama | 404 | Mayor | AC-05 |
| F2-070 | P | Kategori terbesar di dashboard memperhitungkan refund | Nilai kategori berkurang sebesar refund | Minor | F.7.3 |

## 15. Ringkasan usaha (laba rugi)

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-080 | P | Omzet 18jt, HPP 7jt, biaya ops 6,5jt, pajak 180rb | Laba kotor 11jt, laba bersih 4.320.000 | Mayor | AC-50 |
| F2-081 | P | Omzet 0 | Margin "—", tidak error | Mayor | AC-51 |
| F2-082 | P | Subkategori "Kopi Susu" di bawah "Penjualan" | Ikut dihitung sebagai omzet | Mayor | F.6 |
| F2-083 | P | Transaksi bulan lalu | Tidak masuk laba rugi bulan ini | Mayor | AC-28 |
| F2-084 | P | Transfer, penyesuaian, saldo awal di wallet usaha | Tidak masuk laba rugi | Mayor | F.6 |
| F2-085 | N | Ringkasan usaha untuk workspace Pribadi | Ditolak (hanya untuk usaha) | Minor | C.7 |
| F2-086 | N | User lain membuka ringkasan usaha | 404 | Mayor | AC-64 |
| F2-087 | P | Piutang & hutang berjalan tampil di ringkasan | Sisa piutang/hutang aktif dijumlahkan, tidak masuk omzet (basis kas) | Mayor | F.6 |

## 16. Hutang piutang

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-100 | P | Catat piutang Rp1.200.000 ke "Pak Andi" | Tersimpan status "Belum dibayar"; saldo wallet **tidak** berubah | Mayor | F.9 |
| F2-101 | P | Piutang 1,2jt dibayar 500rb ke wallet Kas | Status "Sebagian", sisa 700rb, saldo Kas +500rb, pemasukan +500rb | Mayor | AC-52 |
| F2-102 | P | Bayar sisa 700rb | Status "Lunas", sisa 0 | Mayor | F.9 |
| F2-103 | N | Pembayaran melebihi sisa | Ditolak | Mayor | AC-53 |
| F2-104 | P | Bayar hutang ke supplier 300rb | Pengeluaran +300rb, saldo wallet −300rb | Mayor | F.9 |
| F2-105 | N | Pembayaran nominal 0 / minus / huruf | Ditolak | Mayor | AC-21 |
| F2-106 | N | Pembayaran ke wallet di workspace lain | Ditolak | Mayor | F.10 |
| F2-107 | P | Hapus transaksi pembayaran (dari daftar transaksi) | Sisa hutang/piutang kembali naik, saldo kembali | Mayor | F.12 |
| F2-108 | N | Pulihkan pembayaran yang membuat total bayar > nominal | Ditolak | Mayor | F.9 |
| F2-109 | N | Ubah nominal pembayaran (edit transaksi) sampai melebihi sisa | Ditolak | Mayor | F.9 |
| F2-110 | N | Kecilkan nominal hutang di bawah yang sudah dibayar | Ditolak | Mayor | F.9 |
| F2-111 | N | Hapus hutang yang sudah punya pembayaran aktif | Ditolak dengan pesan jelas | Minor | F.12 |
| F2-112 | P | Kontak yang sama dipakai 2 kali (beda huruf besar/kecil) | Tidak membuat kontak dobel | Minor | — |
| F2-113 | N | User lain membaca/membayar hutang milik user pertama | 404 | Mayor | AC-05 |
| F2-114 | P | Tanggal jatuh tempo lewat dan belum lunas | Ditandai "Jatuh tempo" | Minor | — |
| F2-115 | N | Nominal hutang 0, nama kontak kosong | Ditolak | Minor | G.1 |
| F2-116 | P | Klik "Bayar" dua kali cepat | Hanya 1 pembayaran tersimpan | Mayor | AC-24 |

## 17. Log aktivitas

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-130 | P | Owner membuka Log aktivitas | Tampil aktivitas terbaru (buat, ubah, hapus, pulihkan) dengan waktu dan jenis data | Minor | H Fase 2 |
| F2-131 | N | User lain tidak melihat log milik user pertama | Daftar log user kedua tidak memuat aktivitas user pertama | Mayor | AC-64 |
| F2-132 | P | Refund, hutang, pembayaran, workspace baru | Tercatat di audit log | Mayor | AC-110 |

## 18. Rekonsiliasi

| ID | Jenis | Skenario | Hasil yang diharapkan | Prioritas | Ref |
|---|---|---|---|---|---|
| F2-140 | P | Setelah semua skenario di atas | Rekonsiliasi: 0 selisih saldo, tidak ada refund melebihi asli, tidak ada pembayaran melebihi hutang | Mayor | G.3 |
