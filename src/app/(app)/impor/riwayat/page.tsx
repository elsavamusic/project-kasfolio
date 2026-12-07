import { revertImportAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Empty, Money, PageHeader } from "@/components/ui";
import { formatDateId } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { listImportBatches } from "@/server/imports";
import { getUserTimezone, listWallets } from "@/server/wallets";

export const metadata = { title: "Riwayat impor" };

export default async function ImportHistoryPage() {
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const batches = await listImportBatches(db, user.id);
  const wallets = new Map((await listWallets(db, user.id, { includeArchived: true })).map((w) => [w.id, w.name]));
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Riwayat impor" back="/impor" />
      {batches.length === 0 ? (
        <Empty>Belum pernah mengimpor.</Empty>
      ) : (
        <ul className="space-y-3">
          {batches.map((b) => (
            <li key={b.id} className="rounded-2xl border border-line bg-card p-4">
              <div className="flex justify-between">
                <span className="font-medium">{b.fileName}</span>
                <span className={b.status === "reverted" ? "text-xs text-expense" : "text-xs text-income"}>{b.status === "reverted" ? "Dibatalkan" : "Tersimpan"}</span>
              </div>
              <div className="text-sm text-muted">
                {formatDateId(b.createdAt, tz)} · {wallets.get(b.walletId)} · {b.rowCount} baris
              </div>
              <div className="text-sm">Masuk <Money value={b.totalIncome} className="text-income" /> · Keluar <Money value={b.totalExpense} className="text-expense" /></div>
              {b.status === "committed" && (
                <ConfirmButton
                  className="mt-2"
                  action={revertImportAction.bind(null, b.id)}
                  label="Batalkan impor"
                  variant="secondary"
                  confirmLabel="Ya, batalkan"
                  question={`Semua ${b.rowCount} transaksi dari file ini akan dipindah ke Sampah dan saldo kembali seperti sebelum impor. Lanjutkan?`}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
