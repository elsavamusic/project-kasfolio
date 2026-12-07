import { PageHeader } from "@/components/ui";
import { WalletForm } from "@/components/wallet-forms";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { toLocalDateString } from "@/lib/dates";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Tambah wallet" };

export default async function NewWalletPage() {
  const { user, db } = await requireUser();
  const ws = (await listMemberships(db, user.id)).filter((m) => m.role === "owner" || m.role === "admin");
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Tambah wallet" back="/wallet" />
      <WalletForm defaultDate={toLocalDateString(new Date(), await getUserTimezone(db, user.id))} workspaces={ws.map((w) => ({ id: w.workspaceId, name: w.name }))} />
    </div>
  );
}
