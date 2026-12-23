import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDebtAction } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { DebtForm, PayDebtForm } from "@/components/debt-forms";
import { AnimatedCurrency, FinancialAmount } from "@/components/financial-amount";
import { Alert, Card, PageHeader } from "@/components/ui";
import { formatDateId, toLocalDateString } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { DEBT_STATUS_LABEL, getDebtDetail } from "@/server/debts";
import { AppError } from "@/server/errors";
import { txFormOptions } from "@/server/form-data";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Hutang piutang" };

export default async function DebtDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pesan?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { user, db } = await requireUser();
  let detail;
  try {
    detail = await getDebtDetail(db, user.id, id);
  } catch (err) {
    if (err instanceof AppError) notFound();
    throw err;
  }
  const { debt, payments } = detail;
  const tz = await getUserTimezone(db, user.id);
  const opts = await txFormOptions(db, user.id);
  const wallets = opts.wallets.filter((w) => w.workspaceId === debt.workspaceId);
  const isReceivable = debt.kind === "receivable";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title={isReceivable ? "Piutang" : "Hutang"} back="/hutang" />
      {sp.pesan === "tersimpan" && <Alert tone="success">Tersimpan. Saldo wallet tidak berubah sampai ada pembayaran.</Alert>}
      {sp.pesan === "dibayar" && <Alert tone="success">Pembayaran dicatat dan saldo wallet sudah diperbarui.</Alert>}

      <Card className="space-y-1">
        <div className="text-sm text-muted">{isReceivable ? "Berhutang ke kamu" : "Kamu berhutang ke"}</div>
        <div className="text-lg font-semibold">{debt.contactName}</div>
        {debt.description && <div className="text-sm">{debt.description}</div>}
        <div className="grid grid-cols-3 gap-2 pt-2 text-center text-sm">
          <div><div className="text-xs text-muted">Nominal</div><AnimatedCurrency value={debt.amount} type={isReceivable ? "income" : "expense"} className="font-bold" /></div>
          <div><div className="text-xs text-muted">Dibayar</div><AnimatedCurrency value={debt.paid} type={debt.paid > 0 ? "transfer" : "neutral"} className="font-bold" /></div>
          <div><div className="text-xs text-muted">Sisa</div><AnimatedCurrency value={debt.remaining} type={debt.remaining === 0 ? "neutral" : isReceivable ? "income" : "expense"} className="font-bold" /></div>
        </div>
        <div className="pt-2 text-sm">
          Status: <span className="font-semibold" data-testid="debt-status">{DEBT_STATUS_LABEL[debt.status]}</span>
          {debt.overdue && <span className="font-semibold text-expense"> · lewat jatuh tempo</span>}
        </div>
        <div className="text-xs text-muted">Tanggal {debt.issuedOn}{debt.dueOn && ` · jatuh tempo ${debt.dueOn}`}</div>
      </Card>

      {debt.status !== "paid" && (
        <PayDebtForm
          debtId={debt.id}
          kind={debt.kind}
          remaining={debt.remaining}
          wallets={wallets}
          categories={opts.categories}
          defaultDate={toLocalDateString(new Date(), tz)}
          idempotencyKey={crypto.randomUUID()}
        />
      )}

      {payments.length > 0 && (
        <Card className="space-y-1 text-sm">
          <div className="font-semibold">Riwayat pembayaran</div>
          {payments.map((p) => (
            <Link key={p.transactionId} href={`/transaksi/${p.transactionId}`} className="flex justify-between py-1 hover:underline max-md:min-h-[44px]">
              <span>{formatDateId(p.occurredAt, tz)} · {p.walletName}</span>
              <FinancialAmount value={p.amount} type={isReceivable ? "income" : "expense"} className="font-semibold" />
            </Link>
          ))}
          <p className="text-xs text-muted">Salah catat? Buka pembayarannya lalu hapus. Sisa hutang otomatis kembali.</p>
        </Card>
      )}

      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold max-md:min-h-[44px]">Ubah catatan</summary>
        <div className="mt-3">
          <DebtForm
            workspaces={[]}
            defaultDate={debt.issuedOn}
            initial={{
              id: debt.id, version: debt.version, kind: debt.kind, contactName: debt.contactName, amount: debt.amount,
              description: debt.description, issuedOn: debt.issuedOn, dueOn: debt.dueOn,
            }}
          />
        </div>
      </details>

      {debt.paid === 0 && (
        <ConfirmButton
          action={deleteDebtAction.bind(null, debt.id)}
          label="Hapus catatan"
          question="Catatan hutang/piutang ini akan dihapus. Lanjutkan?"
          confirmLabel="Ya, hapus"
          variant="danger"
          redirectTo="/hutang"
        />
      )}
    </div>
  );
}
