import { randomUUID } from "node:crypto";
import { TxForm } from "@/components/tx-form";
import { TxGuideButton } from "@/components/tx-guide-button";
import { PageHeader } from "@/components/ui";
import { toLocalDateString, toLocalTimeString } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { txFormOptions } from "@/server/form-data";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Catat Transaksi" };

export default async function NewTxPage({
  searchParams,
}: {
  searchParams: Promise<{ jenis?: string; wallet?: string; nominal?: string }>;
}) {
  const { user, db } = await requireUser();
  const sp = await searchParams;
  const tz = await getUserTimezone(db, user.id);
  const { wallets, categories, showWorkspace } = await txFormOptions(db, user.id);
  const now = new Date();
  const mode = sp.jenis === "income" || sp.jenis === "transfer" ? sp.jenis : "expense";
  const initialAmount = sp.nominal && /^\d+$/.test(sp.nominal) && Number(sp.nominal) > 0 ? sp.nominal : undefined;

  const title =
    mode === "transfer"
      ? "Transfer Antar Wallet"
      : mode === "income"
        ? "Catat Pemasukan"
        : "Catat Pengeluaran";
  const subtitle =
    mode === "transfer"
      ? "Pindahkan saldo dari satu dompetmu ke dompet lain tanpa mengubah total seluruh saldo."
      : mode === "income"
        ? "Catat gaji, omzet, atau uang masuk agar saldo wallet dan progres bulananmu akurat."
        : "Catat pengeluaran harianmu dengan cepat agar arus kas dan sisa saldo selalu terjaga.";

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={title}
        subtitle={subtitle}
        back={mode === "transfer" ? "/wallet" : "/"}
        action={<TxGuideButton />}
        confirmUnsaved
      />
      <TxForm
        key={`${mode}-${sp.wallet ?? ""}-${initialAmount ?? ""}`}
        wallets={wallets}
        categories={categories}
        showWorkspace={showWorkspace}
        idempotencyKey={randomUUID()}
        initial={{
          mode,
          walletId: sp.wallet,
          amount: initialAmount,
          date: toLocalDateString(now, tz),
          time: toLocalTimeString(now, tz),
        }}
      />
    </div>
  );
}
