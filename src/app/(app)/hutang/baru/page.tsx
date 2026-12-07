import { DebtForm } from "@/components/debt-forms";
import { PageHeader } from "@/components/ui";
import { toLocalDateString } from "@/lib/dates";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Catat hutang piutang" };

export default async function NewDebtPage({ searchParams }: { searchParams: Promise<{ ws?: string; jenis?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const ms = (await listMemberships(db, user.id)).filter((m) => m.role !== "viewer");
  // Buku yang dipilih di halaman sebelumnya ditaruh paling atas.
  const sorted = [...ms].sort((a, b) => Number(b.workspaceId === sp.ws) - Number(a.workspaceId === sp.ws) || (a.type === "personal" ? -1 : 1));
  const tz = await getUserTimezone(db, user.id);
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Catat hutang / piutang" back="/hutang" />
      <DebtForm
        workspaces={sorted.map((m) => ({ id: m.workspaceId, name: m.name }))}
        defaultDate={toLocalDateString(new Date(), tz)}
        defaultKind={sp.jenis === "hutang" ? "payable" : "receivable"}
      />
    </div>
  );
}
