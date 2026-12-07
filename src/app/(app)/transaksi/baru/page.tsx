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
      <TxForm
        wallets={wallets}
        categories={categories}
        showWorkspace={showWorkspace}
        idempotencyKey={randomUUID()}
        initial={{ mode, walletId: sp.wallet, date: toLocalDateString(now, tz), time: toLocalTimeString(now, tz) }}
      />
    </div>
  );
}
