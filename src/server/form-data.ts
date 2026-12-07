/** Data pilihan untuk form transaksi (wallet aktif + kategori aktif). */
import type { DB } from "@/db/client";
import type { CategoryOption, WalletOption } from "@/components/tx-form";
import { listMemberships } from "./access";
import { listCategories } from "./categories";
import { listWallets } from "./wallets";

export async function txFormOptions(db: DB, userId: string, includeWalletIds: string[] = [], includeCategoryIds: string[] = []) {
  const all = await listWallets(db, userId, { includeArchived: true });
  const wsType = new Map((await listMemberships(db, userId)).map((m) => [m.workspaceId, m.type]));
  const wallets: WalletOption[] = all
    .filter((w) => !w.archivedAt || includeWalletIds.includes(w.id))
    .map((w) => ({
      id: w.id,
      name: w.archivedAt ? `${w.name} (diarsip)` : w.name,
      balance: w.balance,
      workspaceId: w.workspaceId,
      workspaceName: w.workspaceName,
      workspaceType: wsType.get(w.workspaceId),
    }));
  // Kategori aktif, ditambah kategori lama transaksi yang sedang diedit (walau sudah diarsip).
  const tree = await listCategories(db, userId, { includeArchived: includeCategoryIds.length > 0 });
  const keep = (c: { id: string; archivedAt: Date | null }) => !c.archivedAt || includeCategoryIds.includes(c.id);
  const categories: CategoryOption[] = tree.flatMap((p) => [
    ...(keep(p) ? [{ id: p.id, name: p.archivedAt ? `${p.name} (diarsip)` : p.name, kind: p.kind, workspaceId: p.workspaceId }] : []),
    ...p.children.filter(keep).map((c) => ({
      id: c.id, name: c.archivedAt ? `${c.name} (diarsip)` : c.name, kind: c.kind, workspaceId: c.workspaceId, parentName: p.name,
    })),
  ]);
  const showWorkspace = new Set(wallets.map((w) => w.workspaceId)).size > 1;
  return { wallets, categories, showWorkspace };
}
