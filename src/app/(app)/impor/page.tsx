import Link from "next/link";
import { ImportWizard } from "@/components/import-wizard";
import { Alert, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { txFormOptions } from "@/server/form-data";

export const metadata = { title: "Impor Mutasi (BCA, SeaBank & CSV)" };

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { user, db } = await requireUser();
  const sp = await searchParams;
  const { wallets, categories } = await txFormOptions(db, user.id);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Impor Mutasi"
        back="/menu"
        action={
          <Link
            href="/impor/riwayat"
            className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-text transition hover:border-primary/35 hover:bg-primary-soft hover:text-primary max-md:min-h-[44px] max-md:inline-flex max-md:items-center"
          >
            Riwayat Impor
          </Link>
        }
      />
      {wallets.length === 0 ? (
        <Alert tone="info">Buat wallet dulu sebelum mengimpor.</Alert>
      ) : (
        <ImportWizard wallets={wallets} categories={categories} defaultWalletId={sp.wallet} />
      )}
    </div>
  );
}
