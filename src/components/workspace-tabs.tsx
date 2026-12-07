import Link from "next/link";
import { cx } from "./ui";

/** Pemilih konteks: Semua | Pribadi | Usaha... (Blueprint B.2). Hanya tampil kalau ada > 1 workspace. */
export function WorkspaceTabs({
  basePath, workspaces, selectedId, param = "ws", allLabel = "Semua",
}: {
  basePath: string;
  workspaces: { workspaceId: string; name: string; type: string }[];
  selectedId?: string | null;
  param?: string;
  allLabel?: string | null;
}) {
  if (workspaces.length < 2) return null;
  const sorted = [...workspaces].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "personal" ? -1 : 1));
  const items = [...(allLabel ? [{ id: "", label: allLabel }] : []), ...sorted.map((w) => ({ id: w.workspaceId, label: w.name }))];
  return (
    <nav aria-label="Pilih buku" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      {items.map((i) => {
        const active = (selectedId ?? "") === i.id;
        return (
          <Link
            key={i.id || "all"}
            href={i.id ? `${basePath}?${param}=${i.id}` : basePath}
            aria-current={active ? "page" : undefined}
            className={cx(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium",
              active ? "border-primary bg-primary text-white" : "border-line bg-card text-muted hover:bg-line/40",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
