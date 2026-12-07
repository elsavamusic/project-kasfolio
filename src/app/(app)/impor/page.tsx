import Link from "next/link";
import { ImportWizard } from "@/components/import-wizard";
import { Alert, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { txFormOptions } from "@/server/form-data";

export const metadata = { title: "Impor CSV" };

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ wallet?: string }> }) {
  const { user, db } = await requireUser();
  const sp = await searchParams;
  const { wallets, categories } = await txFormOptions(db, user.id);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Impor CSV" back="/menu" action={<Link href="/impor/riwayat" className="text-sm text-primary">Riwayat</Link>} />
      {wallets.length === 0 ? (
        <Alert tone="info">Buat wallet dulu sebelum mengimpor.</Alert>
      ) : (
        <ImportWizard wallets={wallets} categories={categories} defaultWalletId={sp.wallet} />
      )}
    </div>
  );
}
