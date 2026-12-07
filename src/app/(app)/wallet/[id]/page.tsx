import Link from "next/link";
import { notFound } from "next/navigation";
import { archiveWalletAction, deleteWalletAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { TxList } from "@/components/tx-list";
import { Alert, Card, Empty, Money, PageHeader, WALLET_TYPE_LABEL } from "@/components/ui";
import { AdjustForm, WalletForm } from "@/components/wallet-forms";
import { requireUser } from "@/server/auth";
import { AppError } from "@/server/errors";
import { listTransactions } from "@/server/transactions";
import { countWalletActivity, getUserTimezone, getWalletBalance, listWallets } from "@/server/wallets";
import { getWalletFor } from "@/server/access";

export const metadata = { title: "Detail wallet" };

export default async function WalletDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, db } = await requireUser();
  let wallet;
  try {
    wallet = await getWalletFor(db, user.id, id);
  } catch (err) {
    if (err instanceof AppError) notFound();
    throw err;
  }
  const tz = await getUserTimezone(db, user.id);
  const balance = await getWalletBalance(db, user.id, id);
  const info = (await listWallets(db, user.id, { includeArchived: true })).find((w) => w.id === id)!;
  const history = await listTransactions(db, user.id, { walletId: id, limit: 100 });
  const activity = await countWalletActivity(db, id);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title={wallet.name} back="/wallet" />
      {wallet.archivedAt && <Alert tone="warn">Wallet ini diarsipkan: tidak muncul di form transaksi baru, tapi riwayatnya tetap ada.</Alert>}
      <Card>
        <div className="text-sm text-muted">{WALLET_TYPE_LABEL[wallet.walletType]} · Saldo saat ini</div>
        <div className={"text-3xl font-bold " + (balance < 0 ? "text-expense" : "")}><Money value={balance} /></div>
        <div className="mt-1 text-xs text-muted">Saldo awal <Money value={wallet.openingBalance} /> per {wallet.openingDate}</div>
        {info.negativeWarning && <div className="mt-2"><Alert tone="warn">Saldo negatif. Mungkin ada pemasukan yang belum dicatat.</Alert></div>}
        {info.openingAfterFirstTx && <div className="mt-2"><Alert tone="warn">Tanggal saldo awal lebih baru dari transaksi pertama di wallet ini. Cek lagi tanggal saldo awalnya.</Alert></div>}
        {!wallet.archivedAt && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Link href={`/transaksi/baru?jenis=expense&wallet=${id}`} className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-center text-sm font-bold text-expense transition hover:opacity-85">
              ↗ Keluar
            </Link>
            <Link href={`/transaksi/baru?jenis=income&wallet=${id}`} className="rounded-xl bg-[#ECFDF5] px-3.5 py-2.5 text-center text-sm font-bold text-income transition hover:opacity-85">
              ↙ Masuk
            </Link>
            <Link href={`/transaksi/baru?jenis=transfer&wallet=${id}`} className="rounded-xl bg-primary-soft px-3.5 py-2.5 text-center text-sm font-bold text-primary transition hover:opacity-85">
              ⇄ Transfer
            </Link>
            <Link href={`/impor?wallet=${id}`} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-center text-sm font-semibold text-text transition hover:bg-line/50">
              ↑ Impor CSV
            </Link>
          </div>
        )}
      </Card>

      <h2 className="font-semibold">Riwayat</h2>
      {history.items.length === 0 ? <Empty>Belum ada transaksi di wallet ini.</Empty> : <TxList items={history.items} tz={tz} />}

      {!wallet.archivedAt && (
        <details className="rounded-2xl border border-line bg-card p-4">
          <summary className="cursor-pointer font-semibold">Sesuaikan saldo</summary>
          <p className="my-2 text-sm text-muted">Pakai ini kalau saldo di aplikasi beda dengan saldo asli. Selisihnya dicatat sebagai penyesuaian (tidak masuk laporan pemasukan/pengeluaran).</p>
          <AdjustForm walletId={id} />
        </details>
      )}

      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-semibold">Ubah wallet</summary>
        <div className="mt-3">
          <WalletForm defaultDate={wallet.openingDate} workspaces={[]} initial={{ ...wallet, notes: wallet.notes }} />
        </div>
      </details>

      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          action={archiveWalletAction.bind(null, id, !wallet.archivedAt)}
          label={wallet.archivedAt ? "Aktifkan lagi" : "Arsipkan"}
          question={wallet.archivedAt ? undefined : "Wallet akan disembunyikan dari form transaksi baru. Riwayat tetap ada. Lanjutkan?"}
        />
        {activity === 0 && (
          <ConfirmButton action={deleteWalletAction.bind(null, id)} label="Hapus wallet" variant="danger" question="Wallet ini belum punya transaksi dan akan dihapus permanen. Lanjutkan?" confirmLabel="Ya, hapus" />
        )}
      </div>
      {activity > 0 && <p className="text-xs text-muted">Wallet yang sudah punya transaksi tidak bisa dihapus, hanya diarsipkan.</p>}
    </div>
  );
}
