import Link from "next/link";
import { randomUUID } from "node:crypto";
import { PageHeader } from "@/components/ui";
import { TxForm } from "@/components/tx-form";
import { toLocalDateString, toLocalTimeString } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { txFormOptions } from "@/server/form-data";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Tambah transaksi" };

export default async function NewTxPage({ searchParams }: { searchParams: Promise<{ jenis?: string; wallet?: string }> }) {
  const { user, db } = await requireUser();
  const sp = await searchParams;
  const tz = await getUserTimezone(db, user.id);
  const { wallets, categories, showWorkspace } = await txFormOptions(db, user.id);
  const now = new Date();
  const mode = sp.jenis === "income" || sp.jenis === "transfer" ? sp.jenis : "expense";
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Tambah transaksi" back="/" />
      <Link
        href="/struk"
        className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-income/30 bg-[#ECFDF5]/65 px-4 py-3 text-xs font-bold text-income transition hover:border-income hover:bg-[#ECFDF5]"
      >
        <span className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span>Punya screenshot bukti transfer? Scan Struk Otomatis</span>
        </span>
        <span>→</span>
      </Link>
      <TxForm
        key={`${mode}-${sp.wallet ?? ""}`}
        wallets={wallets}
        categories={categories}
        showWorkspace={showWorkspace}
        idempotencyKey={randomUUID()}
        initial={{ mode, walletId: sp.wallet, date: toLocalDateString(now, tz), time: toLocalTimeString(now, tz) }}
      />
    </div>
  );
}
