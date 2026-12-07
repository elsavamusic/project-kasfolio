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

## Checklist sebelum merge
- [ ] Sudah dicoba di tampilan HP (mobile-first)
- [ ] Tidak ada file `.env`, password, API key, atau token yang ikut ter-commit
- [ ] Perhitungan uang memakai bilangan bulat (`bigint`), bukan float
- [ ] Saldo tetap dihitung dari transaksi (ledger), tidak diketik manual
- [ ] Kalau mengubah tabel: ada file migrasi baru di `drizzle/` (`npm run db:generate`)
- [ ] Semua akses data lewat `src/server/access.ts` (isolasi antar user terjaga)
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, dan `npm run build` lulus
