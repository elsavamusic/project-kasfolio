/**
 * Pengecekan kesehatan data (Blueprint G.3). Dipakai test otomatis dan bisa
 * dijalankan manual: `npm run reconcile`.
 */
import { sql } from "drizzle-orm";
import type { DB } from "@/db/client";

export type ReconcileReport = { ok: boolean; problems: string[] };

async function rows<T>(db: DB, query: ReturnType<typeof sql>): Promise<T[]> {
  const res = (await db.execute(query)) as unknown as { rows: T[] };
  return res.rows;
}

export async function reconcile(db: DB): Promise<ReconcileReport> {
  const problems: string[] = [];

  // 1. Setiap transfer aktif punya tepat 2 kaki aktif dengan nominal sama; transfer terhapus punya 0 kaki aktif.
  const badTransfers = await rows<{ id: string; legs: number; deleted: boolean }>(db, sql`
    select t.id, count(x.id)::int as legs, (t.deleted_at is not null) as deleted
    from transfers t
    left join transactions x on x.transfer_id = t.id and x.deleted_at is null
    group by t.id
    having (t.deleted_at is null and (count(x.id) <> 2
              or sum(case when x.type = 'transfer_out' then 1 else 0 end) <> 1
              or sum(case when x.type = 'transfer_in' then 1 else 0 end) <> 1
              or bool_or(x.amount <> t.amount)))
        or (t.deleted_at is not null and count(x.id) <> 0)`);
  for (const b of badTransfers) problems.push(`Transfer ${b.id} punya ${b.legs} kaki aktif (tidak sesuai).`);

  // 2. workspace_id transaksi = workspace wallet-nya.
  const badWs = await rows<{ id: string }>(db, sql`
    select x.id from transactions x join wallets w on w.id = x.wallet_id where x.workspace_id <> w.workspace_id`);
  for (const b of badWs) problems.push(`Transaksi ${b.id} workspace-nya beda dengan wallet.`);

  // 3. Kategori transaksi harus satu workspace dan jenisnya cocok.
  const badCat = await rows<{ id: string }>(db, sql`
    select x.id from transactions x join categories c on c.id = x.category_id
    where c.workspace_id <> x.workspace_id or (x.type in ('income','expense') and c.kind <> x.type)`);
  for (const b of badCat) problems.push(`Transaksi ${b.id} memakai kategori yang tidak cocok.`);

  // 4. Arah uang sesuai jenis transaksi.
  const badDir = await rows<{ id: string }>(db, sql`
    select id from transactions where
      (type in ('income','transfer_in') and direction <> 1) or
      (type in ('expense','transfer_out') and direction <> -1)`);
  for (const b of badDir) problems.push(`Transaksi ${b.id} arah uangnya salah.`);

  // 5. Income/expense wajib punya kategori.
  const noCat = await rows<{ id: string }>(db, sql`
    select id from transactions where type in ('income','expense') and category_id is null`);
  for (const b of noCat) problems.push(`Transaksi ${b.id} tidak punya kategori.`);

  // 6. Saldo awal di ledger = opening_balance wallet.
  const badOpening = await rows<{ id: string }>(db, sql`
    select w.id from wallets w
    left join transactions x on x.wallet_id = w.id and x.type = 'opening' and x.deleted_at is null
    group by w.id, w.opening_balance
    having coalesce(sum(x.amount * x.direction), 0) <> w.opening_balance`);
  for (const b of badOpening) problems.push(`Saldo awal wallet ${b.id} tidak sama dengan ledger.`);

  // 7. Total refund ≤ nominal asli.
  const badRefund = await rows<{ id: string }>(db, sql`
    select o.id from transactions o join transactions r on r.refund_of_id = o.id and r.deleted_at is null
    group by o.id, o.amount having sum(r.amount) > o.amount`);
  for (const b of badRefund) problems.push(`Refund transaksi ${b.id} melebihi nominal asli.`);

  // 8. Arah refund: refund pengeluaran = uang kembali (+1), refund pemasukan = uang keluar (−1).
  const badRefundDir = await rows<{ id: string }>(db, sql`
    select r.id from transactions r join transactions o on o.id = r.refund_of_id
    where r.type = 'refund' and ((o.type = 'expense' and r.direction <> 1) or (o.type = 'income' and r.direction <> -1)
      or r.workspace_id <> o.workspace_id)`);
  for (const b of badRefundDir) problems.push(`Refund ${b.id} arah atau workspace-nya salah.`);

  // 9. Total pembayaran aktif ≤ nominal hutang/piutang.
  const badDebt = await rows<{ id: string }>(db, sql`
    select d.id from debts d join debt_payments p on p.debt_id = d.id
    join transactions x on x.id = p.transaction_id and x.deleted_at is null
    group by d.id, d.amount having sum(x.amount) > d.amount`);
  for (const b of badDebt) problems.push(`Pembayaran hutang/piutang ${b.id} melebihi nominalnya.`);

  // 10. Pembayaran hutang ada di workspace hutangnya dan jenisnya cocok.
  const badPay = await rows<{ id: string }>(db, sql`
    select x.id from debt_payments p join debts d on d.id = p.debt_id join transactions x on x.id = p.transaction_id
    where x.workspace_id <> d.workspace_id
       or (d.kind = 'receivable' and x.type <> 'income') or (d.kind = 'payable' and x.type <> 'expense')`);
  for (const b of badPay) problems.push(`Pembayaran ${b.id} tidak cocok dengan hutang/piutangnya.`);

  // 11. Hutang usaha ke pemilik tidak negatif (pengembalian ≤ pinjaman).
  const badLoan = await rows<{ ws: string }>(db, sql`
    select w.id as ws from workspaces w
    where w.type = 'business' and coalesce((
      select sum(case when t.transfer_kind = 'owner_loan' and tw.workspace_id = w.id then t.amount
                      when t.transfer_kind = 'loan_repayment' and fw.workspace_id = w.id then -t.amount else 0 end)
      from transfers t join wallets fw on fw.id = t.from_wallet_id join wallets tw on tw.id = t.to_wallet_id
      where t.deleted_at is null), 0) < 0`);
  for (const b of badLoan) problems.push(`Pengembalian pinjaman di workspace ${b.ws} melebihi pinjaman pemilik.`);

  return { ok: problems.length === 0, problems };
}
