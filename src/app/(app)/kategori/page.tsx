import { CategoryManager } from "@/components/category-manager";
import { WorkspaceTabs } from "@/components/workspace-tabs";
import { PageHeader } from "@/components/ui";
import { listMemberships } from "@/server/access";
import { requireUser } from "@/server/auth";
import { listCategories, listRules } from "@/server/categories";

export const metadata = { title: "Kategori" };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ ws?: string }> }) {
  const sp = await searchParams;
  const { user, db } = await requireUser();
  const memberships = await listMemberships(db, user.id);
  const ws = memberships.find((m) => m.workspaceId === sp.ws) ?? memberships.find((m) => m.type === "personal")!;
  const tree = await listCategories(db, user.id, { workspaceId: ws.workspaceId, includeArchived: true });
  const rules = await listRules(db, user.id, ws.workspaceId);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Kategori" back="/menu" />
      <WorkspaceTabs basePath="/kategori" workspaces={memberships} selectedId={ws.workspaceId} allLabel={null} />
      <CategoryManager key={ws.workspaceId} workspaceId={ws.workspaceId} business={ws.type === "business"} tree={tree} rules={rules} />
    </div>
  );
}
