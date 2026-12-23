"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveCategoryAction, deleteCategoryAction, deleteRuleAction, mergeCategoryAction, saveCategoryAction, type ActionResult,
} from "@/app/actions";
import { ModernSelect } from "./modern-select";
import { useSafeForm } from "./use-safe-form";
import { Alert, Button, Dot, Field, cx, inputClass } from "./ui";

type Cat = { id: string; name: string; kind: "income" | "expense"; color: string; systemKey: string | null; archivedAt: Date | null; parentId: string | null; reportGroup: string };
type Node = Cat & { children: Cat[] };
type Rule = { id: string; keyword: string; categoryName: string; source: string };

/** Kelompok laba rugi untuk kategori usaha (Blueprint F.6). */
const GROUPS: Record<"income" | "expense", Array<[string, string]>> = {
  income: [["revenue", "Omzet"], ["other_income", "Pendapatan lain"]],
  expense: [["cogs", "HPP (bahan, kemasan)"], ["opex", "Biaya operasional"], ["tax", "Pajak"], ["other_expense", "Beban lain"]],
};
const GROUP_LABEL: Record<string, string> = Object.fromEntries([...GROUPS.income, ...GROUPS.expense]);

const COLORS = ["#F97316", "#0EA5E9", "#A855F7", "#EAB308", "#EF4444", "#16A34A", "#EC4899", "#64748B"];

export function CategoryManager({ workspaceId, business = false, tree, rules }: { workspaceId: string; business?: boolean; tree: Node[]; rules: Rule[] }) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  // Form tambah & ubah punya status sendiri supaya pesan errornya muncul di form yang benar.
  const add = useSafeForm(saveCategoryAction, { resetOnSuccess: true });
  const edit = useSafeForm(saveCategoryAction);
  const [parentId, setParentId] = useState("");
  const [handledAdd, setHandledAdd] = useState(add.state);
  if (handledAdd !== add.state) {
    setHandledAdd(add.state);
    if (add.state.ok) setParentId("");
  }
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState("");
  const router = useRouter();

  const list = tree.filter((c) => c.kind === kind);
  const active = list.filter((c) => !c.archivedAt);
  const archived = list.flatMap((c) => [c, ...c.children]).filter((c) => c.archivedAt);
  const flat = active.flatMap((c) => [c, ...c.children.filter((k) => !k.archivedAt)]);
  const sel = flat.find((c) => c.id === selected) ?? archived.find((c) => c.id === selected);

  const select = (id: string | null) => {
    setSelected(id);
    setMergeTarget("");
    edit.clear();
  };

  const run = (fn: () => Promise<ActionResult>, ok?: string) =>
    start(async () => {
      const r = await fn();
      if (r.error) setMsg({ tone: "error", text: r.error });
      else {
        setMsg({ tone: "success", text: r.message ?? ok ?? "Berhasil." });
        setSelected(null);
        setMergeTarget("");
      }
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1">
        {(["expense", "income"] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setKind(k); select(null); setParentId(""); add.clear(); }}
            className={cx("min-h-[44px] rounded-lg py-2 text-sm font-semibold", kind === k ? "bg-card shadow" : "text-muted")}>
            {k === "expense" ? "Pengeluaran" : "Pemasukan"}
          </button>
        ))}
      </div>

      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {active.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => select(c.id === selected ? null : c.id)} className="flex min-h-[48px] w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-line/40">
              <Dot color={c.color} /> <span className="flex-1">{c.name}</span>
              {business && <span className="text-xs text-muted">{GROUP_LABEL[c.reportGroup]}</span>}
              {c.systemKey && <span className="text-xs text-muted">sistem</span>}
            </button>
            {c.children.filter((k) => !k.archivedAt).map((k) => (
              <button key={k.id} type="button" onClick={() => select(k.id === selected ? null : k.id)} className="flex min-h-[44px] w-full items-center gap-3 py-2 pl-9 pr-3 text-left text-sm hover:bg-line/40">
                <Dot color={k.color} /> <span className="flex-1">{k.name}</span>
              </button>
            ))}
          </li>
        ))}
      </ul>

      {sel && (
        <div className="space-y-3 rounded-2xl border border-primary/40 bg-card p-4">
          <div className="font-semibold">Kategori: {sel.name}</div>
          {sel.archivedAt ? (
            <Button variant="secondary" disabled={busy} onClick={() => run(() => archiveCategoryAction(sel.id, false), "Kategori diaktifkan lagi.")}>Aktifkan lagi</Button>
          ) : (
            <>
              {/* key: tanpa ini isian kategori sebelumnya terbawa saat memilih kategori lain */}
              <form key={sel.id} {...edit.formProps} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={sel.id} />
                <input type="hidden" name="kind" value={sel.kind} />
                <input name="name" defaultValue={sel.name} required maxLength={50} className={inputClass} aria-label="Nama kategori" />
                {edit.err("name") && <p className="w-full text-xs font-semibold text-expense">{edit.err("name")}</p>}
                {edit.generalError("name") && <p className="w-full text-xs font-semibold text-expense">{edit.generalError("name")}</p>}
                {business && !sel.parentId && (
                  <ModernSelect
                    name="reportGroup"
                    title="Kelompok laporan"
                    ariaLabel="Kelompok laporan"
                    defaultValue={sel.reportGroup}
                    className="w-full"
                    options={GROUPS[sel.kind].map(([v, l]) => ({ value: v, label: l }))}
                  />
                )}
                <Button type="submit" variant="secondary" disabled={edit.pending}>Simpan</Button>
              </form>
              {!sel.systemKey && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={busy} onClick={() => run(() => archiveCategoryAction(sel.id, true), "Kategori diarsipkan.")}>Arsipkan</Button>
                  <Button variant="danger" disabled={busy} onClick={() => run(() => deleteCategoryAction(sel.id), "Kategori dihapus.")}>Hapus</Button>
                </div>
              )}
              {!sel.systemKey && (
                <div className="flex gap-2">
                  <ModernSelect
                    title="Gabungkan ke kategori"
                    ariaLabel="Gabungkan ke"
                    value={mergeTarget}
                    onChange={setMergeTarget}
                    placeholder="Gabungkan ke kategori..."
                    className="flex-1"
                    options={[
                      { value: "", label: "Gabungkan ke kategori..." },
                      ...flat.filter((c) => c.id !== sel.id && c.parentId !== sel.id).map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                  <Button variant="secondary" disabled={!mergeTarget || busy} onClick={() => run(() => mergeCategoryAction(sel.id, mergeTarget))}>Gabung</Button>
                </div>
              )}
              <p className="text-xs text-muted">Kategori yang sudah dipakai tidak bisa dihapus. Pilih Arsipkan atau Gabungkan supaya laporan tetap benar.</p>
            </>
          )}
        </div>
      )}

      <form {...add.formProps} className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <div className="font-semibold">Tambah kategori {kind === "expense" ? "pengeluaran" : "pemasukan"}</div>
        {add.generalError("name", "parentId") && <Alert>{add.generalError("name", "parentId")}</Alert>}
        {add.state.message && <Alert tone="success">{add.state.message}</Alert>}
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <input type="hidden" name="kind" value={kind} />
        <Field label="Nama" error={add.err("name")}><input name="name" required maxLength={50} className={inputClass} /></Field>
        {business && (
          <Field label="Masuk laporan laba rugi sebagai" hint="Subkategori otomatis ikut kelompok induknya">
            <ModernSelect
              name="reportGroup"
              key={kind}
              title="Kelompok laporan"
              defaultValue={kind === "income" ? "revenue" : "opex"}
              options={GROUPS[kind].map(([v, l]) => ({ value: v, label: l }))}
            />
          </Field>
        )}
        <Field label="Jadikan subkategori dari (opsional)" error={add.err("parentId")}>
          <ModernSelect
            name="parentId"
            title="Kategori induk"
            value={parentId}
            onChange={setParentId}
            options={[
              { value: "", label: "— Kategori utama —" },
              ...active.filter((c) => !c.systemKey).map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c, i) => (
            <label key={c}>
              <input type="radio" name="color" value={c} defaultChecked={i === 0} className="peer sr-only" />
              <span className="block size-[40px] cursor-pointer rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-primary" style={{ background: c }} />
            </label>
          ))}
        </div>
        <Button type="submit" disabled={add.pending}>{add.pending ? "Menyimpan..." : "Tambah"}</Button>
      </form>

      {archived.length > 0 && (
        <details>
          <summary className="cursor-pointer py-3 text-sm text-muted max-md:min-h-[44px]">Diarsipkan ({archived.length})</summary>
          <ul className="mt-2 space-y-1">
            {archived.map((c) => (
              <li key={c.id}><button type="button" className="min-h-[44px] text-sm text-primary" onClick={() => select(c.id)}>{c.name}</button></li>
            ))}
          </ul>
        </details>
      )}

      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="-my-3 cursor-pointer py-3 font-semibold max-md:min-h-[44px]">Aturan otomatis ({rules.length})</summary>
        <p className="my-2 text-sm text-muted">Dipakai saat impor: kalau deskripsi mengandung kata kunci, kategorinya diisi otomatis.</p>
        <ul className="divide-y divide-line text-sm">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2">
              <span>&ldquo;{r.keyword}&rdquo; → {r.categoryName} <span className="text-xs text-muted">({r.source === "default" ? "bawaan" : r.source === "learned" ? "dipelajari" : "buatan"})</span></span>
              <button type="button" disabled={busy} onClick={() => run(() => deleteRuleAction(r.id), "Aturan dihapus.")} className="min-h-[44px] shrink-0 px-2 text-xs font-bold text-expense">Hapus</button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
