# Rancangan Multi-User, Goals Bersama & Gabungan Project Keuangan

> **Tanggal:** 7 Desember 2026
> **Fondasi yang sudah ada di Database:** tabel `workspaces` + `workspace_members` dengan peran (`owner`, `admin`, `finance`, `viewer`) dan penjaga akses terpusat di `src/server/access.ts`.

---

## 1. Kolaborasi Multi-User (Pasangan / Tim Usaha / Partner Project)

Setiap user tetap memiliki **1 Workspace Pribadi** yang **100% privat** (tidak pernah bisa dilihat orang lain). Kolaborasi terjadi melalui **Workspace Bersama (Usaha / Keluarga / Project)**:

```mermaid
flowchart TD
    U1["User A (Yudha)"] --> P1["Buku Pribadi A (Privat)"]
    U2["User B (Pasangan / Tim)"] --> P2["Buku Pribadi B (Privat)"]
    U1 -->|"Owner"| S1["Project / Usaha Bersama"]
    U2 -->|"Admin / Finance / Viewer"| S1
    S1 --> G1["Goals Bersama (Target Dana)"]
    S1 --> L1["Ledger, Laba Rugi & Log Aktivitas"]
```

| Role | Lihat Saldo & Laporan | Catat/Edit Transaksi | Kelola Wallet, Kategori & Undang Anggota |
|---|---|---|---|
| **Owner** | ✓ | ✓ | ✓ (+ hapus/arsip workspace) |
| **Admin** | ✓ | ✓ | ✓ |
| **Finance** | ✓ | ✓ | — |
| **Viewer** | ✓ (read-only) | — | — |

**Alur Undangan (memakai jalur Resend yang sudah ada):**
1. Owner memasukkan email partner & memilih role (`Admin / Finance / Viewer`).
2. Sistem membuat token undangan di tabel `workspace_invites` (berlaku 7 hari) dan mengirim email undangan via `src/server/email.ts`.
3. Partner klik link → jika belum punya akun, diarahkan daftar dulu; setelah login otomatis bergabung ke workspace bersama dan langsung bisa saling memantau arus kas & log aktivitas.

---

## 2. Goals / Target Tabungan Bersama (`goals` & `goal_contributions`)

Dirancang agar beberapa user bisa **menggabungkan tabungan untuk 1 tujuan bersama** (contoh: *DP Rumah*, *Dana Nikah*, *Modal Usaha Cabang 2*, *Dana Darurat Keluarga*):

- **Tabel `goals`:**
  - `id`, `workspace_id`, `name`, `target_amount` (`bigint`), `deadline_on` (`date`), `color`, `icon`, `status` (`active` | `achieved` | `archived`), `created_by`.
- **Tabel `goal_contributions`:**
  - `id`, `goal_id`, `user_id`, `transaction_id` (opsional, tertaut ke transaksi nyata di wallet agar konsisten dengan prinsip ledger!), `amount` (`bigint`), `note`, `contributed_at`.
- **Tampilan Interaktif:**
  - **Barometer Progress Goal** (`64% tercapai · Rp32.000.000 / Rp50.000.000`).
  - **Rincian Kontribusi per Anggota** (mis. Yudha 60%, Partner 40%) + estimasi tabungan bulanan yang dibutuhkan untuk mencapai deadline.

---

## 3. Tampilan Gabungan Multi-Project (Portfolio View)

- Di tab Beranda, selain `Semua`, `Pribadi`, dan tiap `Usaha`, bisa memilih **Grup / Filter Multi-Project** (contoh: centang *Elsava Picks* + *Elsava Studio* saja) untuk melihat:
  - Total saldo gabungan lintas project terpilih
  - Total Laba Rugi konsolidasi (Omzet & Laba Bersih gabungan)
  - Barometer kesehatan kas gabungan.
