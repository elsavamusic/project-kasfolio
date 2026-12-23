import Link from "next/link";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { Empty, PageHeader } from "@/components/ui";
import { formatDateId, toLocalTimeString } from "@/lib/dates";
import { listActivity } from "@/server/activity";
import { requireUser } from "@/server/auth";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Log aktivitas" };

const LINKABLE: Record<string, string> = { transaction: "/transaksi/", refund: "/transaksi/", debt_payment: "/transaksi/", wallet: "/wallet/", debt: "/hutang/" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ ws?: string; sebelum?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const before = sp.sebelum ? new Date(sp.sebelum) : undefined;
  const { items, nextBefore, workspaces } = await listActivity(db, user.id, { workspaceId: sp.ws, before });
  const ws = workspaces.find((w) => w.id === sp.ws)?.id;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Log aktivitas" back="/menu" />
      <p className="text-sm text-muted">Catatan setiap perubahan data: siapa, kapan, dan apa. Tidak bisa diubah atau dihapus.</p>
      <WorkspaceTabs basePath="/log" workspaces={workspaces.map((w) => ({ workspaceId: w.id, name: w.name, type: "" }))} selectedId={ws} />
      {items.length === 0 ? (
        <Empty>Belum ada aktivitas.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card text-sm">
          {items.map((i) => {
            const href = LINKABLE[i.entityType] && i.entityId && i.action !== "delete" ? `${LINKABLE[i.entityType]}${i.entityId}` : null;
            const body = (
              <>
                <div>
                  <span className="font-medium">{i.actionLabel} {i.entityLabel}</span>
                  {i.summary && <span className="text-muted"> · {i.summary}</span>}
                </div>
                <div className="text-xs text-muted">
                  {formatDateId(i.createdAt, tz)} {toLocalTimeString(i.createdAt, tz)} · {i.actorName}
                  {workspaces.length > 1 && !ws && ` · ${i.workspaceName}`}
                </div>
              </>
            );
            return (
              <li key={i.id}>
                {href ? <Link href={href} className="block px-3 py-2.5 hover:bg-line/40 max-md:min-h-[44px]">{body}</Link> : <div className="px-3 py-2.5">{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
      {nextBefore && (
        <Link
          href={`/log?${new URLSearchParams({ ...(ws ? { ws } : {}), sebelum: nextBefore.toISOString() }).toString()}`}
          className="block text-center text-sm text-primary max-md:min-h-[44px]"
        >
          Lebih lama →
        </Link>
      )}
    </div>
  );
}
