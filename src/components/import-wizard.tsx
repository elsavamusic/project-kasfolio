"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { commitImportAction, previewImportAction } from "@/app/actions";
import type { ImportField } from "@/lib/import-parse";
import type { PreviewResult, PreviewRow, RowStatus } from "@/server/imports";
import { Alert, Button, Field, Money, cx, inputClass } from "./ui";

type WalletOpt = { id: string; name: string; workspaceId: string };
type CatOpt = { id: string; name: string; kind: "income" | "expense"; workspaceId: string; parentName?: string };

const FIELD_LABEL: Record<ImportField, string> = {
  date: "Tanggal", description: "Deskripsi", amount: "Nominal", type: "Jenis", category: "Kategori",
  subcategory: "Subkategori", notes: "Catatan", tags: "Tag", debit: "Debit (keluar)", credit: "Kredit (masuk)", ignore: "— Abaikan —",
};
const STATUS: Record<RowStatus, { label: string; cls: string }> = {
  ready: { label: "Siap", cls: "text-income" },
  review: { label: "Perlu dicek", cls: "text-amber-600" },
  duplicate: { label: "Duplikat", cls: "text-muted" },
  error: { label: "Error", cls: "text-expense" },
};

export function ImportWizard({ wallets, categories, defaultWalletId }: { wallets: WalletOpt[]; categories: CatOpt[]; defaultWalletId?: string }) {
  const [walletId, setWalletId] = useState(defaultWalletId ?? wallets[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [filter, setFilter] = useState<RowStatus | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [learn, setLearn] = useState<Record<number, boolean>>({});
  const [done, setDone] = useState<{ count: number } | null>(null);
  const [step, setStep] = useState<"pick" | "preview" | "confirm">("pick");
  const [pending, start] = useTransition();
  const [commitKey, setCommitKey] = useState<string | null>(null);

  const wallet = wallets.find((w) => w.id === walletId);
  const cats = useMemo(() => categories.filter((c) => c.workspaceId === wallet?.workspaceId), [categories, wallet?.workspaceId]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return setError("File terlalu besar (maksimal 5 MB).");
    if (/\.xlsx?$/i.test(f.name)) return setError("File Excel (.xlsx) belum didukung langsung. Di Excel pilih File → Save As → CSV, lalu upload file CSV-nya.");
    setFile({ name: f.name, text: await f.text() });
  }

  const load = (mapping?: PreviewResult["mapping"]) =>
    start(async () => {
      if (!file) return setError("Pilih file CSV dulu.");
      setError(null);
      const r = await previewImportAction(walletId, file.text, mapping);
      if (r.error || !r.data) return setError(r.error ?? "Gagal membaca file.");
      setPreview(r.data);
      setRows(r.data.rows);
      setLearn({});
      setCommitKey(crypto.randomUUID()); // satu kunci per pratinjau → klik ganda tetap 1 impor
      setStep("preview");
    });

  function updateRow(i: number, patch: Partial<PreviewRow>, learnable = false) {
    setRows((prev) =>
      prev.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, ...patch };
        if (patch.type && patch.type !== r.type) next.categoryId = null;
        if (next.status === "error" && next.amount && next.date && next.description && next.type && next.categoryId && r.reasons.every((x) => x.startsWith("Jenis"))) {
          next.status = "ready";
          next.reasons = [];
          next.include = true;
        }
        if (next.status === "review" && next.categoryId && patch.categoryId) next.status = "ready";
        return next;
      }),
    );
    if (learnable) setLearn((l) => ({ ...l, [i]: l[i] ?? false }));
  }

  const included = rows.filter((r) => r.include && r.status !== "error");
  const invalidIncluded = included.filter((r) => !r.type || !r.categoryId || !r.date || !r.amount);
  const totalIn = included.filter((r) => r.type === "income").reduce((s, r) => s + (r.amount ?? 0), 0);
  const totalOut = included.filter((r) => r.type === "expense").reduce((s, r) => s + (r.amount ?? 0), 0);
  const counts = rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {} as Record<string, number>);
  const shown = rows.map((r, i) => ({ r, i })).filter(({ r }) => filter === "all" || r.status === filter).slice(0, 300);

  const commit = () =>
    start(async () => {
      setError(null);
      const learnRules = Object.entries(learn)
        .filter(([, on]) => on)
        .map(([i]) => rows[Number(i)])
        .filter((r) => r.categoryId)
        .map((r) => ({ keyword: r.description.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 2).join(" "), categoryId: r.categoryId! }));
      const res = await commitImportAction({
        walletId,
        fileName: file?.name ?? "impor.csv",
        rows: included.map((r) => ({ line: r.line, date: r.date!, description: r.description, amount: r.amount!, type: r.type!, categoryId: r.categoryId!, notes: r.notes })),
        learnRules,
        idempotencyKey: commitKey ?? undefined,
      });
      if (res.error) return setError(res.error);
      setDone({ count: included.length });
    });

  if (done) {
    return (
      <div className="space-y-3">
        <Alert tone="success">{done.count} transaksi berhasil diimpor ke {wallet?.name}.</Alert>
        <div className="flex gap-2">
          <Link href={`/wallet/${walletId}`} className="rounded-xl bg-primary px-4 py-2 font-semibold text-white">Lihat wallet</Link>
          <Link href="/impor/riwayat" className="rounded-xl border border-line px-4 py-2">Riwayat impor</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="flex gap-2 text-xs text-muted">
        {["Wallet & file", "Pratinjau", "Konfirmasi"].map((s, i) => (
          <li key={s} className={cx(["pick", "preview", "confirm"].indexOf(step) >= i && "font-semibold text-primary")}>{i + 1}. {s}</li>
        ))}
      </ol>
      {error && <Alert>{error}</Alert>}

      {step === "pick" && (
        <div className="space-y-4">
          <Field label="Impor ke wallet">
            <select value={walletId} onChange={(e) => setWalletId(e.target.value)} className={inputClass}>
              {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
          <Field label="File CSV" hint="Maksimal 5 MB atau 5.000 baris. Bisa dari Excel/Google Sheets (simpan sebagai CSV) atau mutasi bank.">
            <input type="file" accept=".csv,text/csv,.txt" onChange={onFile} className={inputClass} />
          </Field>
          <Button onClick={() => load()} disabled={!file || !walletId || pending}>{pending ? "Membaca..." : "Lanjut ke pratinjau"}</Button>
          <p className="text-sm">
            Belum punya file? <a href="/template/kasfolio-template.csv" className="text-primary underline">Download template CSV</a>
          </p>
        </div>
      )}

      {step === "preview" && preview && preview.problems.length > 0 && (
        <MappingForm header={preview.header} mapping={preview.mapping} problems={preview.problems} onSubmit={load} pending={pending} onBack={() => setStep("pick")} />
      )}

      {step === "preview" && preview && preview.problems.length === 0 && (
        <div className="space-y-3">
          <div className="text-sm">Ke: <b>{wallet?.name}</b> · {rows.length} baris</div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Chip on={filter === "all"} onClick={() => setFilter("all")}>Semua {rows.length}</Chip>
            {(Object.keys(STATUS) as RowStatus[]).map((s) => (
              <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>{STATUS[s].label} {counts[s] ?? 0}</Chip>
            ))}
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {shown.map(({ r, i }) => {
              const rowCats = cats.filter((c) => c.kind === r.type);
              return (
                <li key={r.line} className={cx("space-y-1.5 px-3 py-2.5 text-sm", !r.include && "opacity-60")}>
                  <div className="flex items-start gap-2">
                    <input type="checkbox" checked={r.include} disabled={r.status === "error"} onChange={(e) => updateRow(i, { include: e.target.checked })} className="mt-1" aria-label="Impor baris ini" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <span className="truncate font-medium">{r.description || "(tanpa deskripsi)"}</span>
                        {r.amount !== null && <Money value={r.type === "expense" ? -r.amount : r.amount} sign className={r.type === "expense" ? "text-expense" : r.type === "income" ? "text-income" : ""} />}
                      </div>
                      <div className="text-xs text-muted">Baris {r.line} · {r.date ?? "tanggal?"} · <span className={STATUS[r.status].cls}>{STATUS[r.status].label}</span></div>
                    </div>
                  </div>
                  {r.reasons.length > 0 && <div className="pl-6 text-xs text-muted">{r.reasons.join(" ")}</div>}
                  {r.status !== "error" || r.reasons.every((x) => x.startsWith("Jenis")) ? (
                    <div className="flex gap-2 pl-6">
                      <select value={r.type ?? ""} onChange={(e) => updateRow(i, { type: (e.target.value || null) as PreviewRow["type"] })} className={inputClass + " py-1.5 text-xs"} aria-label="Jenis">
                        <option value="">Jenis?</option>
                        <option value="expense">Pengeluaran</option>
                        <option value="income">Pemasukan</option>
                      </select>
                      <select value={r.categoryId ?? ""} onChange={(e) => updateRow(i, { categoryId: e.target.value || null }, true)} className={inputClass + " py-1.5 text-xs"} aria-label="Kategori" disabled={!r.type}>
                        <option value="">Kategori?</option>
                        {rowCats.map((c) => <option key={c.id} value={c.id}>{c.parentName ? `${c.parentName} › ${c.name}` : c.name}</option>)}
                      </select>
                    </div>
                  ) : null}
                  {i in learn && r.categoryId && (
                    <label className="flex items-center gap-2 pl-6 text-xs">
                      <input type="checkbox" checked={!!learn[i]} onChange={(e) => setLearn((l) => ({ ...l, [i]: e.target.checked }))} />
                      Selalu kategorikan &ldquo;{r.description.toLowerCase().split(/\s+/).slice(0, 2).join(" ")}&rdquo; seperti ini
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          {shown.length === 300 && <p className="text-xs text-muted">Menampilkan 300 baris pertama untuk filter ini. Semua baris tetap ikut diproses.</p>}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep("pick")}>Kembali</Button>
            <Button onClick={() => setStep("confirm")} disabled={included.length === 0 || invalidIncluded.length > 0}>
              Lanjut ke konfirmasi ({included.length})
            </Button>
          </div>
          {invalidIncluded.length > 0 && <Alert tone="warn">{invalidIncluded.length} baris yang dicentang belum punya jenis atau kategori.</Alert>}
        </div>
      )}

      {step === "confirm" && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-card p-4 text-sm">
            <div><b>{included.length}</b> transaksi akan dimasukkan ke <b>{wallet?.name}</b></div>
            <div>Masuk <Money value={totalIn} className="text-income" /> · Keluar <Money value={totalOut} className="text-expense" /></div>
            <div className="mt-2 text-muted">Semua disimpan sekaligus. Kalau ada yang salah, kamu bisa membatalkan impor ini dari halaman Riwayat impor.</div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep("preview")}>Kembali</Button>
            <Button onClick={commit} disabled={pending}>{pending ? "Menyimpan..." : "Simpan semua"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx("rounded-full border px-3 py-1", on ? "border-primary bg-primary/10 text-primary" : "border-line")}>
      {children}
    </button>
  );
}

function MappingForm({
  header, mapping, problems, onSubmit, pending, onBack,
}: {
  header: string[];
  mapping: Record<number, ImportField>;
  problems: string[];
  onSubmit: (m: Record<number, ImportField>) => void;
  pending: boolean;
  onBack: () => void;
}) {
  const [m, setM] = useState(mapping);
  return (
    <div className="space-y-3">
      <Alert tone="warn">Kolom file belum dikenali. Cocokkan kolom file dengan isian Kasfolio. {problems.join(" ")}</Alert>
      {header.map((h, i) => (
        <Field key={i} label={`Kolom "${h || `#${i + 1}`}"`}>
          <select value={m[i] ?? "ignore"} onChange={(e) => setM({ ...m, [i]: e.target.value as ImportField })} className={inputClass}>
            {(Object.keys(FIELD_LABEL) as ImportField[]).map((f) => <option key={f} value={f}>{FIELD_LABEL[f]}</option>)}
          </select>
        </Field>
      ))}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onBack}>Kembali</Button>
        <Button onClick={() => onSubmit(m)} disabled={pending}>{pending ? "Membaca..." : "Pakai pemetaan ini"}</Button>
      </div>
    </div>
  );
}
