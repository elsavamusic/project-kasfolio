import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteTransactionAction, restoreTransactionAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { RefundForm } from "@/components/refund-form";
import { TxForm } from "@/components/tx-form";
import { Alert, Card, Money, PageHeader, TX_TYPE_LABEL, TxAmount } from "@/components/ui";
import { formatDateId, toLocalDateString, toLocalTimeString } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { AppError } from "@/server/errors";
import { txFormOptions } from "@/server/form-data";
import { getTransactionDetail, TRANSFER_KIND_LABEL } from "@/server/transactions";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Detail transaksi" };

export default async function TxDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pesan?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { user, db } = await requireUser();
  let detail;
  try {
    detail = await getTransactionDetail(db, user.id, id);
  } catch (err) {
    // Milik orang lain atau tidak ada → 404 yang sama (AC-05).
    if (err instanceof AppError) notFound();
    throw err;
  }
  const { tx, transfer, feeOfTransferId, refunds, debtId } = detail;
  const tz = await getUserTimezone(db, user.id);
  const walletIds = transfer ? [transfer.fromWalletId, transfer.toWalletId] : [tx.walletId];
  const { wallets, categories, showWorkspace } = await txFormOptions(db, user.id, walletIds, tx.categoryId ? [tx.categoryId] : []);
  const editable = !tx.deletedAt && !feeOfTransferId && (tx.type === "income" || tx.type === "expense" || !!transfer);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title={TX_TYPE_LABEL[tx.type] ?? "Transaksi"} back="/transaksi" />
      {tx.deletedAt && (
        <Alert tone="warn">
          Transaksi ini ada di Sampah.{" "}
          <ConfirmButton action={restoreTransactionAction.bind(null, tx.id)} label="Pulihkan" variant="ghost" className="inline-block" />
        </Alert>
      )}
      {feeOfTransferId && (
        <Alert tone="info">
          Ini biaya admin dari sebuah transfer. Ubah lewat transfernya.
        </Alert>
      )}
      {sp.pesan === "refund" && <Alert tone="success">Refund tersimpan.</Alert>}
      {tx.refundOfId && (
        <Alert tone="info">
          Ini refund dari transaksi lain. <Link href={`/transaksi/${tx.refundOfId}`} className="underline">Lihat transaksi asli</Link>. Untuk mengubah, hapus lalu buat refund baru.
        </Alert>
      )}
      {debtId && (
        <Alert tone="info">
          Ini pembayaran hutang/piutang. <Link href={`/hutang/${debtId}`} className="underline">Lihat catatannya</Link>
        </Alert>
      )}
      {tx.importBatchId && <Alert tone="info">Transaksi ini berasal dari impor file. <Link href="/impor/riwayat" className="underline">Lihat riwayat impor</Link></Alert>}

      {editable ? (
        <TxForm
          wallets={wallets}
          categories={categories}
          showWorkspace={showWorkspace}
          lockMode
          initial={
            transfer
              ? {
                  transferId: transfer.id, version: transfer.version, mode: "transfer",
                  walletId: transfer.fromWalletId, toWalletId: transfer.toWalletId, amount: String(transfer.amount),
                  fee: transfer.feeAmount ? String(transfer.feeAmount) : "", kind: transfer.transferKind, date: toLocalDateString(transfer.occurredAt, tz),
                  time: toLocalTimeString(transfer.occurredAt, tz), description: transfer.description ?? "",
                }
              : {
                  id: tx.id, version: tx.version, mode: tx.type as "income" | "expense", walletId: tx.walletId,
                  categoryId: tx.categoryId ?? undefined, amount: String(tx.amount), date: toLocalDateString(tx.occurredAt, tz),
                  time: toLocalTimeString(tx.occurredAt, tz), description: tx.description ?? "", notes: tx.notes ?? "",
                }
          }
        />
      ) : (
        <Card className="space-y-1">
          <div className="text-2xl font-bold"><TxAmount type={tx.type} signed={tx.amount * tx.direction} /></div>
          <div className="text-sm text-muted">{formatDateId(tx.occurredAt, tz)} · {toLocalTimeString(tx.occurredAt, tz)}</div>
          {tx.description && <div>{tx.description}</div>}
          {transfer && transfer.transferKind !== "regular" && <div className="text-sm text-muted">{TRANSFER_KIND_LABEL[transfer.transferKind]}</div>}
          {tx.type === "opening" && <div className="text-sm text-muted">Saldo awal diubah lewat halaman wallet.</div>}
        </Card>
      )}

      {((refunds && !tx.deletedAt && !feeOfTransferId && !debtId) || (!tx.deletedAt && tx.type !== "opening" && !feeOfTransferId)) && (
        <div className="mt-6 space-y-3 border-t border-line pt-5">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Aksi Lainnya</div>

          {refunds && !tx.deletedAt && !feeOfTransferId && !debtId && (
            <section className="space-y-3">
              {refunds.items.length > 0 && (
                <Card className="space-y-1.5 text-sm">
                  <div className="font-bold text-text">Refund ({refunds.items.length})</div>
                  {refunds.items.map((r) => (
                    <Link key={r.id} href={`/transaksi/${r.id}`} className="flex justify-between py-1 hover:underline max-md:min-h-[44px]">
                      <span>{formatDateId(r.occurredAt, tz)} · {r.description}</span>
                      <Money value={r.amount} />
                    </Link>
                  ))}
                  <div className="flex justify-between border-t border-line pt-2 text-muted">
                    <span>Sisa yang bisa di-refund</span><Money value={refunds.remaining} />
                  </div>
                </Card>
              )}
              <RefundForm
                originalId={tx.id}
                originalType={tx.type as "income" | "expense"}
                remaining={refunds.remaining}
                defaultDate={toLocalDateString(new Date(), tz)}
                idempotencyKey={crypto.randomUUID()}
              />
            </section>
          )}

          {!tx.deletedAt && tx.type !== "opening" && !feeOfTransferId && (
            <ConfirmButton
              action={deleteTransactionAction.bind(null, tx.id)}
              label={transfer ? "🗑 Hapus transfer" : "🗑 Hapus transaksi"}
              question={transfer ? "Kedua sisi transfer (dan biaya adminnya) akan dipindah ke Sampah. Lanjutkan?" : refunds && refunds.items.length > 0 ? "Transaksi dan semua refund-nya akan dipindah ke Sampah dan bisa dipulihkan dalam 30 hari. Lanjutkan?" : "Transaksi akan dipindah ke Sampah dan bisa dipulihkan dalam 30 hari. Lanjutkan?"}
              confirmLabel="Ya, hapus"
              variant="danger"
              redirectTo="/transaksi?pesan=dihapus"
              className="w-full"
            />
          )}
        </div>
      )}
    </div>
  );
}
