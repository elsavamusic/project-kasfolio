import Link from "next/link";
import { AnimatedCurrency } from "@/components/financial-amount";
import { NewBusinessForm } from "@/components/business-forms";
import { Card, Empty, PageHeader } from "@/components/ui";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { listWallets } from "@/server/wallets";

export const metadata = { title: "Usaha" };

export default async function BusinessListPage() {
  const { user, db } = await requireUser();
  const biz = (await listMemberships(db, user.id)).filter((m) => m.type === "business");
  const wallets = await listWallets(db, user.id);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Usaha" back="/menu" />
      <p className="text-sm text-muted">
        Pisahkan uang usaha dari uang pribadi. Setiap usaha punya wallet, kategori, dan laporan laba rugi sendiri.
        Pindahkan uang pribadi ke usaha lewat Transfer dengan jenis &ldquo;Setoran modal&rdquo; atau &ldquo;Pinjaman pemilik&rdquo;.
      </p>
      {biz.length === 0 ? (
        <Empty>Belum ada usaha.</Empty>
      ) : (
        <ul className="space-y-2">
          {biz.map((b) => {
            const balance = wallets.filter((w) => w.workspaceId === b.workspaceId).reduce((s, w) => s + w.balance, 0);
            return (
              <li key={b.workspaceId}>
                <Link href={`/usaha/${b.workspaceId}`}>
                  <Card className="flex items-center justify-between hover:bg-line/40">
                    <div>
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-xs text-muted">Saldo semua wallet usaha</div>
                    </div>
                    <AnimatedCurrency value={balance} type="balance" className="font-bold" />
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <NewBusinessForm />
    </div>
  );
}
