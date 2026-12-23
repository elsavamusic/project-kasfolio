"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { commitImportAction, previewImportAction } from "@/app/actions";
import { BANKS, type BankId } from "@/lib/bank-source";
import { bcaStatementToCsv } from "@/lib/bca-statement";
import { reviseRow, type RowPatch } from "@/lib/import-edit";
import type { ImportField } from "@/lib/import-parse";
import { formatNominalInput } from "@/lib/money";
import { seabankStatementToCsv, type StatementResult } from "@/lib/seabank-statement";
import { readStatementPdfInBrowser } from "@/lib/statement-pdf-browser";
import type { PreviewResult, PreviewRow, RowStatus } from "@/server/imports";
import { BankBadge, BankLogo, SupportedBanks } from "./bank-badge";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Alert, Button, Card, Field, Money, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

type WalletOpt = { id: string; name: string; workspaceId: string };
type CatOpt = { id: string; name: string; kind: "income" | "expense"; workspaceId: string; parentName?: string };

const FIELD_LABEL: Record<ImportField, string> = {
  date: "Tanggal",
  description: "Deskripsi",
  amount: "Nominal",
  type: "Jenis",
  category: "Kategori",
  subcategory: "Subkategori",
  notes: "Catatan",
  tags: "Tag",
  debit: "Debit (keluar)",
  credit: "Kredit (masuk)",
  reference: "No. referensi",
  balance: "Saldo",
  check: "Perlu diperiksa",
  ignore: "— Abaikan —",
};

const STATUS: Record<RowStatus, { label: string; cls: string; badge: string; desc: string }> = {
  ready: {
    label: "Siap",
    cls: "text-income",
    badge: "bg-[#ECFDF5] text-income",
    desc: "Lengkap & siap disimpan",
  },
  review: {
    label: "Perlu dicek",
    cls: "text-[#D97706]",
    badge: "bg-[#FFFBEB] text-[#D97706]",
    desc: "Kategori atau hasil baca belum pasti, bisa dikoreksi",
  },
  duplicate: {
    label: "Duplikat",
    cls: "text-muted",
    badge: "bg-surface text-muted",
    desc: "Mirip transaksi yang sudah ada (tidak dicentang otomatis)",
  },
  error: {
    label: "Error",
    cls: "text-expense",
    badge: "bg-[#FEF2F2] text-expense",
    desc: "Data tidak valid & tidak bisa disimpan",
  },
};

/** Ubah hasil baca PDF menjadi CSV impor. BCA tetap memakai konversi yang sudah ada. */
function statementToCsv(result: StatementResult, excludeSelfTransfers: boolean) {
  return result.source.bank === "bca"
    ? bcaStatementToCsv(result, { excludeSelfTransfers })
    : seabankStatementToCsv(result, { excludeSelfTransfers });
}

export function ImportWizard({
  wallets,
  categories,
  defaultWalletId,
}: {
  wallets: WalletOpt[];
  categories: CatOpt[];
  defaultWalletId?: string;
}) {
  const [sourceMode, setSourceMode] = useState<"bank_pdf" | "csv">("bank_pdf");
  const [walletId, setWalletId] = useState(defaultWalletId ?? wallets[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);

  // State PDF mutasi bank (BCA / SeaBank)
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPassword, setPdfPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [parsingPdf, setParsingPdf] = useState(false);
  const [statement, setStatement] = useState<StatementResult | null>(null);
  const [chosenBank, setChosenBank] = useState<BankId | undefined>();
  const [askBank, setAskBank] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [excludeSelfTransfers, setExcludeSelfTransfers] = useState(false);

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

  const selfTransferCount = useMemo(
    () => (statement ? statement.transactions.filter((t) => t.possibleSelfTransfer).length : 0),
    [statement],
  );

  async function parseSelectedPdf(targetFile: File, password?: string, bank?: BankId) {
    setError(null);
    setParsingPdf(true);
    const res = await readStatementPdfInBrowser(targetFile, password || undefined, bank);
    setParsingPdf(false);
    setAskBank(!res.ok && res.reason === "unknown_bank");
    if (!res.ok) {
      const locked = res.reason === "password";
      setStatement(null);
      setNeedsPassword(locked);
      // Password dan pilihan bank punya kotak isian sendiri, jadi tidak perlu pesan error ganda.
      setError(res.reason === "error" ? res.message : null);
      notifyPopup({
        tone: res.reason === "error" ? "error" : "warn",
        title: locked ? "PDF Terkunci Password" : res.reason === "unknown_bank" ? "Pilih Bank Dulu" : "Upload Mutasi Gagal",
        message: res.message,
      });
      return;
    }
    setNeedsPassword(false);
    setStatement(res.data);
    notifyPopup({
      tone: "success",
      title: `Mutasi ${BANKS[res.data.source.bank].name} Berhasil Dibaca!`,
      message: `${res.data.transactions.length} transaksi (${res.data.periodLabel ?? `${res.data.month}/${res.data.year}`}) terbaca dengan ${res.data.checksum.matched ? `total 100% cocok dengan ringkasan ${BANKS[res.data.source.bank].name}` : "siap diperiksa"}.`,
    });
  }

  async function onPdfChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setStatement(null);
    setNeedsPassword(false);
    setPdfPassword("");
    setAskBank(false);
    setChosenBank(undefined);
    setPdfFile(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) {
      const msg = "File PDF terlalu besar (maksimal 15 MB).";
      setError(msg);
      notifyPopup({ tone: "error", title: "Ukuran File Terlalu Besar", message: msg });
      return;
    }
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") {
      const msg = f.type.startsWith("image/")
        ? "File ini gambar. Untuk screenshot bukti satu transaksi, pakai menu Scan Struk. Di sini pilih PDF mutasi dari BCA atau SeaBank."
        : "Format file salah. Pilih PDF mutasi dari myBCA, KlikBCA, atau SeaBank.";
      setError(msg);
      notifyPopup({ tone: "error", title: "Format File Tidak Didukung", message: msg });
      return;
    }
    setPdfFile(f);
    await parseSelectedPdf(f);
  }

  function downloadCleanCsv() {
    if (!statement) return;
    const csv = "\uFEFF" + statementToCsv(statement, excludeSelfTransfers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const periodSlug = (statement.periodLabel ?? `${statement.year}-${String(statement.month).padStart(2, "0")}`)
      .toLowerCase()
      .replace(/\s+/g, "-");
    a.href = url;
    a.download = `mutasi-${statement.source.bank}-${periodSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      const msg = "File terlalu besar (maksimal 5 MB).";
      setError(msg);
      notifyPopup({ tone: "error", title: "Ukuran File Terlalu Besar", message: msg });
      return;
    }
    if (/\.xlsx?$/i.test(f.name)) {
      const msg = "File Excel (.xlsx) belum didukung langsung. Di Excel pilih File → Save As → CSV (UTF-8), lalu upload file CSV-nya.";
      setError(msg);
      notifyPopup({ tone: "error", title: "Format Excel Belum Didukung", message: msg });
      return;
    }
    if (!/\.(csv|txt)$/i.test(f.name) && !f.type.includes("csv") && !f.type.includes("text")) {
      const msg = "Format file salah. Upload file mutasi berformat .csv (atau gunakan tab Mutasi Bank untuk file .pdf).";
      setError(msg);
      notifyPopup({ tone: "error", title: "Format File Tidak Didukung", message: msg });
      return;
    }
    const text = await f.text();
    if (!text.trim() || text.includes("\u0000")) {
      const msg = "Isi file CSV kosong atau tidak terbaca sebagai teks CSV yang valid.";
      setError(msg);
      notifyPopup({ tone: "error", title: "File CSV Tidak Valid", message: msg });
      return;
    }
    setFile({ name: f.name, text });
  }

  const loadPreview = (csvOverride?: { name: string; text: string }, mapping?: PreviewResult["mapping"]) =>
    start(async () => {
      const target = csvOverride ?? file;
      if (!target) {
        const msg = "Pilih file mutasi dulu.";
        setError(msg);
        notifyPopup({ tone: "error", title: "Belum Ada File", message: msg });
        return;
      }
      if (csvOverride) setFile(csvOverride);
      setError(null);
      const r = await previewImportAction(walletId, target.text, mapping, sourceMode === "bank_pdf" ? statement?.source.bank : undefined);
      if (r.error || !r.data) {
        const msg = r.error ?? "Gagal membaca file mutasi. Pastikan format kolom sudah benar.";
        setError(msg);
        notifyPopup({ tone: "error", title: "Gagal Membaca Mutasi", message: msg });
        return;
      }
      setPreview(r.data);
      setRows(r.data.rows);
      setFilter("all");
      setLearn({});
      setEditing(null);
      setCommitKey(crypto.randomUUID());
      setStep("preview");
      if (r.data.problems.length > 0) {
        notifyPopup({
          tone: "warn",
          title: "Kolom Perlu Dicocokkan",
          message: "Format kolom file berbeda dari template standar. Cocokkan kolomnya terlebih dahulu.",
        });
      } else {
        const dupCount = r.data.rows.filter((x) => x.status === "duplicate").length;
        notifyPopup({
          tone: "success",
          title: "Pratinjau Mutasi Siap!",
          message: `${r.data.rows.length} baris berhasil dimuat${dupCount > 0 ? ` (${dupCount} terdeteksi sudah pernah diimpor)` : ""}. Periksa lalu klik Simpan.`,
        });
      }
    });

  function proceedFromPdf() {
    if (!statement) return;
    const csvText = statementToCsv(statement, excludeSelfTransfers);
    const name = pdfFile?.name ? `${pdfFile.name.replace(/\.pdf$/i, "")}.csv` : `mutasi-${statement.source.bank}.csv`;
    loadPreview({ name, text: csvText });
  }

  function updateRow(i: number, patch: RowPatch, learnable = false) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? reviseRow(r, patch) : r)));
    if (learnable) setLearn((l) => ({ ...l, [i]: l[i] ?? false }));
  }

  function toggleRow(i: number, include: boolean) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, include } : r)));
  }

  function bulkSelect(mode: "ready_review" | "none") {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        include: mode === "none" ? false : !r.doubtful && (r.status === "ready" || r.status === "review"),
      })),
    );
  }

  const included = rows.filter((r) => r.include && r.status !== "error");
  const invalidIncluded = included.filter((r) => !r.type || !r.categoryId || !r.date || !r.amount || !r.description.trim());
  const totalIn = included.filter((r) => r.type === "income").reduce((s, r) => s + (r.amount ?? 0), 0);
  const totalOut = included.filter((r) => r.type === "expense").reduce((s, r) => s + (r.amount ?? 0), 0);
  const counts = rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {} as Record<string, number>);
  // Baris yang sedang dikoreksi tetap tampil walau statusnya berubah.
  const shown = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r, i }) => filter === "all" || r.status === filter || i === editing)
    .slice(0, 300);

  const commit = () =>
    start(async () => {
      setError(null);
      const learnRules = Object.entries(learn)
        .filter(([, on]) => on)
        .map(([i]) => rows[Number(i)])
        .filter((r) => r.categoryId)
        .map((r) => ({
          keyword: r.description
            .toLowerCase()
            .replace(/[^a-z0-9 ]+/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .split(" ")
            .slice(0, 2)
            .join(" "),
          categoryId: r.categoryId!,
        }));
      const res = await commitImportAction({
        walletId,
        fileName: file?.name ?? "impor.csv",
        rows: included.map((r) => ({
          line: r.line,
          date: r.date!,
          description: r.description,
          amount: r.amount!,
          type: r.type!,
          categoryId: r.categoryId!,
          notes: r.notes,
        })),
        learnRules,
        idempotencyKey: commitKey ?? undefined,
      });
      if (res.error) {
        setError(res.error);
        notifyPopup({ tone: "error", title: "Gagal Menyimpan Mutasi", message: res.error });
        return;
      }
      setDone({ count: included.length });
      notifyPopup({
        tone: "success",
        title: "Mutasi Berhasil Diimpor!",
        message: `${included.length} transaksi sudah masuk ke wallet ${wallet?.name ?? ""} dan saldo langsung terbarui.`,
      });
    });

  if (done) {
    return (
      <Card className="space-y-4 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#ECFDF5] text-2xl font-extrabold text-income">
          ✓
        </div>
        <h2 className="text-xl font-extrabold text-text">Impor Bulk Selesai!</h2>
        <p className="text-sm text-muted">
          <b>{done.count} transaksi</b> berhasil masuk ke wallet <b>{wallet?.name}</b>. Saldo &amp; grafik langsung diperbarui.
        </p>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <Link
            href={`/wallet/${walletId}`}
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-b from-[#1778FF] to-primary px-5 py-3 text-sm font-bold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)] transition hover:-translate-y-0.5 max-md:min-h-[44px]"
          >
            Lihat Saldo Wallet →
          </Link>
          <Link
            href="/impor/riwayat"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-surface px-5 py-3 text-sm font-bold text-text transition hover:bg-line/50 max-md:min-h-[44px]"
          >
            Riwayat Impor (Bisa Batal 1 Klik)
          </Link>
        </div>
      </Card>
    );
  }

  const stepIndex = ["pick", "preview", "confirm"].indexOf(step);

  return (
    <div className="space-y-5">
      {/* Visual 3-Step Stepper */}
      <ol className="grid grid-cols-3 gap-2">
        {[
          { num: 1, title: "Pilih File", short: "Pilih File" },
          { num: 2, title: "Pratinjau & Kategori", short: "Pratinjau" },
          { num: 3, title: "Simpan Bulk", short: "Simpan" },
        ].map((s, i) => {
          const isActive = stepIndex === i;
          const isDone = stepIndex > i;
          return (
            <li
              key={s.num}
              className={cx(
                "flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center text-[11px] font-bold transition sm:flex-row sm:justify-start sm:gap-2 sm:px-3 sm:text-left sm:text-xs",
                isActive
                  ? "border-primary bg-primary-soft text-primary"
                  : isDone
                    ? "border-income/30 bg-[#ECFDF5] text-income"
                    : "border-line bg-surface text-muted",
              )}
            >
              <span
                className={cx(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                  isActive ? "bg-primary text-white" : isDone ? "bg-income text-white" : "bg-line text-muted",
                )}
              >
                {isDone ? "✓" : s.num}
              </span>
              <span className="sm:hidden">{s.short}</span>
              <span className="hidden truncate sm:inline">{s.title}</span>
            </li>
          );
        })}
      </ol>

      {error && <Alert>{error}</Alert>}

      {step === "pick" && (
        <div className="space-y-4">
          {/* Pilihan Wallet Tujuan */}
          <Card className="space-y-3">
            <Field label="1. Pilih wallet tujuan impor" hint="Semua transaksi hasil impor akan masuk ke wallet ini">
              <ModernSelect
                title="Pilih wallet tujuan impor"
                value={walletId}
                onChange={setWalletId}
                options={wallets.map((w) => ({ value: w.id, label: w.name }))}
              />
            </Field>
          </Card>

          {/* Pilihan Mode Sumber: PDF Mutasi Bank vs Bulk CSV */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1.5">
            <button
              type="button"
              onClick={() => {
                setSourceMode("bank_pdf");
                setError(null);
              }}
              className={cx(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition-all duration-200 max-md:min-h-[44px]",
                sourceMode === "bank_pdf"
                  ? "bg-gradient-to-b from-[#1778FF] to-primary text-white shadow-[0_4px_12px_rgba(10,104,244,0.28)]"
                  : "text-muted hover:text-text",
              )}
            >
              <span>🏦</span>
              <span>Mutasi Bank (PDF)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode("csv");
                setError(null);
              }}
              className={cx(
                "flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition-all duration-200 max-md:min-h-[44px]",
                sourceMode === "csv"
                  ? "bg-gradient-to-b from-[#1778FF] to-primary text-white shadow-[0_4px_12px_rgba(10,104,244,0.28)]"
                  : "text-muted hover:text-text",
              )}
            >
              <span>📄</span>
              <span>Bulk CSV / Excel</span>
            </button>
          </div>

          {sourceMode === "bank_pdf" ? (
            <div className="space-y-4">
              {/* Panduan 3 langkah PDF mutasi bank */}
              <Card className="space-y-3 border-primary/25 bg-primary-soft/45">
                <div className="text-sm font-extrabold text-primary">Cara Impor PDF Mutasi</div>
                <ol className="space-y-1.5 text-[13px] text-text">
                  <li>
                    <b>1.</b> Unduh PDF mutasi bulanan: <b>e-Statement</b> dari <b>myBCA</b> / <b>KlikBCA</b>, atau <b>Rekening Koran</b> dari aplikasi <b>SeaBank</b>.
                  </li>
                  <li>
                    <b>2.</b> Upload file PDF di bawah ini — <b>dibaca 100% di browser HP/laptop kamu</b> (file asli tidak pernah dikirim ke server).
                  </li>
                  <li>
                    <b>3.</b> Banknya dikenali otomatis dan totalnya dicocokkan dengan ringkasan bank. Kamu periksa dulu, baru simpan.
                  </li>
                </ol>
              </Card>

              <Card className="space-y-4">
                <SupportedBanks />
                <Field label="2. Pilih file PDF mutasi" hint="BCA (Tahapan / Xpresi / Bisnis) atau SeaBank, maks. 15 MB">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={onPdfChange}
                    className={inputClass + " file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"}
                  />
                </Field>

                {parsingPdf && (
                  <Alert tone="info">Mengenali bank dan membaca transaksi di perangkatmu...</Alert>
                )}

                {needsPassword && pdfFile && (
                  <div className="space-y-2 rounded-2xl border border-amber-300 bg-[#FFFBEB] p-4">
                    <div className="text-sm font-bold text-amber-900">PDF Terkunci Password</div>
                    <p className="text-xs text-amber-800">
                      Masukkan password dari bank. e-Statement BCA dari email biasanya memakai tanggal lahir (format <code>DDMMYYYY</code>, mis. <code>17081995</code>).
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={pdfPassword}
                        onChange={(e) => setPdfPassword(e.target.value)}
                        placeholder="Masukkan password PDF..."
                        className={inputClass}
                      />
                      <Button
                        type="button"
                        disabled={!pdfPassword || parsingPdf}
                        onClick={() => parseSelectedPdf(pdfFile, pdfPassword, chosenBank)}
                      >
                        Buka PDF
                      </Button>
                    </div>
                  </div>
                )}

                {askBank && pdfFile && (
                  <div className="space-y-3 rounded-2xl border border-amber-300 bg-[#FFFBEB] p-4">
                    <div>
                      <div className="text-sm font-bold text-amber-900">Mutasi ini dari bank mana?</div>
                      <p className="text-xs text-amber-800">Bank di file ini belum dikenali otomatis. Pilih banknya supaya bisa dibaca.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(BANKS) as BankId[]).map((b) => (
                        <button
                          key={b}
                          type="button"
                          disabled={parsingPdf}
                          onClick={() => {
                            setChosenBank(b);
                            parseSelectedPdf(pdfFile, pdfPassword, b);
                          }}
                          className="flex min-h-[48px] items-center justify-center rounded-xl border border-line bg-white px-3 transition hover:border-primary disabled:opacity-50"
                        >
                          <BankLogo bank={b} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {statement && (
                  <div className="space-y-4 rounded-2xl border border-line bg-surface p-4">
                    <BankBadge source={statement.source} />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Hasil Baca PDF · {statement.pageCount} halaman
                          {statement.maskedAccount ? ` · Rek ${statement.maskedAccount}` : ""}
                        </div>
                        <div className="text-base font-extrabold text-text">
                          Periode {statement.periodLabel ?? `${statement.month}/${statement.year}`}
                        </div>
                      </div>
                      {statement.checksum.available && (
                        <span
                          className={cx(
                            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
                            statement.checksum.matched ? "bg-[#ECFDF5] text-income" : "bg-[#FFFBEB] text-[#D97706]",
                          )}
                        >
                          {statement.checksum.matched ? `✓ 100% Cocok Ringkasan ${BANKS[statement.source.bank].name}` : "⚠ Perlu cek ringkasan"}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-sm">
                      <div className="rounded-xl border border-line bg-card p-3">
                        <div className="text-xs font-medium text-muted">Mutasi Masuk ({statement.checksum.parsedCrCount}x)</div>
                        <div className="mt-0.5 text-base font-extrabold text-income">
                          <Money value={statement.checksum.parsedCrTotal} />
                        </div>
                      </div>
                      <div className="rounded-xl border border-line bg-card p-3">
                        <div className="text-xs font-medium text-muted">Mutasi Keluar ({statement.checksum.parsedDbCount}x)</div>
                        <div className="mt-0.5 text-base font-extrabold text-expense">
                          <Money value={statement.checksum.parsedDbTotal} />
                        </div>
                      </div>
                    </div>

                    {statement.warnings.length > 0 && (
                      <Alert tone="warn">{statement.warnings.join(" ")}</Alert>
                    )}

                    {selfTransferCount > 0 && (
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-card p-3 text-xs">
                        <input
                          type="checkbox"
                          checked={excludeSelfTransfers}
                          onChange={(e) => setExcludeSelfTransfers(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span className="leading-relaxed text-text">
                          <b>Kecualikan {selfTransferCount} transaksi Top-Up E-Wallet / Tarik Tunai ATM / Pindah Rekening Sendiri.</b>{" "}
                          <span className="text-muted">
                            Centang ini jika GoPay, ShopeePay, DANA, atau Cash dicatat sebagai wallet terpisah di Kasfolio agar tidak dihitung ganda sebagai pengeluaran.
                          </span>
                        </span>
                      </label>
                    )}

                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <Button
                        type="button"
                        className="flex-1"
                        disabled={pending || !walletId}
                        onClick={proceedFromPdf}
                      >
                        {pending
                          ? "Menyiapkan pratinjau..."
                          : `Lanjut Pratinjau & Simpan Bulk (${
                              statement.transactions.length - (excludeSelfTransfers ? selfTransferCount : 0)
                            }) →`}
                      </Button>
                      <Button type="button" variant="secondary" onClick={downloadCleanCsv}>
                        ↓ Download CSV Bersih
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Panduan Format Bulk CSV yang Jelas */}
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-text">Format Bulk CSV yang Didukung</div>
                    <p className="text-xs text-muted">
                      Bisa memakai template resmi Kasfolio atau file CSV mutasi bank (kolom Debit/Kredit otomatis dikenali).
                    </p>
                  </div>
                  <a
                    href="/template/kasfolio-template.csv"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary-soft px-3.5 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-white max-md:min-h-[44px]"
                  >
                    ↓ Unduh Template CSV
                  </a>
                </div>

                <div className="overflow-x-auto rounded-xl border border-line bg-surface">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="px-3 py-2 font-bold">tanggal*</th>
                        <th className="px-3 py-2 font-bold">deskripsi*</th>
                        <th className="px-3 py-2 font-bold">nominal*</th>
                        <th className="px-3 py-2 font-bold">jenis</th>
                        <th className="px-3 py-2 font-bold">kategori</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line font-medium text-text">
                      <tr>
                        <td className="px-3 py-2 num">2026-12-01</td>
                        <td className="px-3 py-2">Gaji Bulanan</td>
                        <td className="px-3 py-2 num text-income">8000000</td>
                        <td className="px-3 py-2">pemasukan</td>
                        <td className="px-3 py-2">Gaji</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 num">02/12/2026</td>
                        <td className="px-3 py-2">Makan siang</td>
                        <td className="px-3 py-2 num text-expense">25000</td>
                        <td className="px-3 py-2">pengeluaran</td>
                        <td className="px-3 py-2">Makanan</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-muted">
                  * Kolom wajib. Pemisah koma (<code>,</code>) maupun titik koma (<code>;</code> Excel Indonesia) otomatis dikenali. Maksimal 5.000 baris per impor.
                </p>
              </Card>

              <Card className="space-y-4">
                <Field label="2. Pilih file CSV" hint="Dari Excel: pilih File → Save As → CSV UTF-8 (.csv)">
                  <input
                    type="file"
                    accept=".csv,text/csv,.txt"
                    onChange={onCsvFile}
                    className={inputClass + " file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"}
                  />
                </Field>
                <Button onClick={() => loadPreview()} disabled={!file || !walletId || pending} className="w-full">
                  {pending ? "Membaca file..." : "Lanjut ke Pratinjau →"}
                </Button>
              </Card>
            </div>
          )}
        </div>
      )}

      {step === "preview" && preview && preview.problems.length > 0 && (
        <MappingForm
          header={preview.header}
          mapping={preview.mapping}
          problems={preview.problems}
          onSubmit={(m) => loadPreview(undefined, m)}
          pending={pending}
          onBack={() => setStep("pick")}
        />
      )}

      {step === "preview" && preview && preview.problems.length === 0 && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                Impor ke <b>{wallet?.name}</b> · <b>{rows.length} baris</b> ditemukan
              </div>
              {sourceMode === "bank_pdf" && statement && <BankBadge source={statement.source} />}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => bulkSelect("ready_review")}
                  className="rounded-lg bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary hover:text-white max-md:min-h-[44px]"
                >
                  Centang semua siap
                </button>
                <button
                  type="button"
                  onClick={() => bulkSelect("none")}
                  className="rounded-lg bg-surface px-2.5 py-1 text-xs font-bold text-muted hover:text-expense max-md:min-h-[44px]"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <Chip on={filter === "all"} onClick={() => setFilter("all")}>
                Semua ({rows.length})
              </Chip>
              {(Object.keys(STATUS) as RowStatus[]).map((s) => (
                <Chip key={s} on={filter === s} onClick={() => setFilter(s)}>
                  {STATUS[s].label} ({counts[s] ?? 0})
                </Chip>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface p-2.5 text-[11px] text-muted sm:grid-cols-4">
              {(Object.keys(STATUS) as RowStatus[]).map((s) => (
                <div key={s}>
                  <span className={cx("font-bold", STATUS[s].cls)}>{STATUS[s].label}:</span> {STATUS[s].desc}
                </div>
              ))}
            </div>
          </Card>

          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            {shown.map(({ r, i }) => {
              const rowCats = cats.filter((c) => c.kind === r.type);
              return (
                <li key={r.line} className={cx("space-y-2 px-4 py-3 text-sm transition", !r.include && "bg-surface/60 opacity-60")}>
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={r.include}
                      disabled={r.status === "error"}
                      onChange={(e) => toggleRow(i, e.target.checked)}
                      className="mt-1"
                      aria-label="Impor baris ini"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate font-bold text-text">{r.description || "(tanpa deskripsi)"}</span>
                        {r.amount !== null && (
                          <Money
                            value={r.type === "expense" ? -r.amount : r.amount}
                            sign
                            className={cx("shrink-0 font-bold", r.type === "expense" ? "text-expense" : r.type === "income" ? "text-income" : "")}
                          />
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span>Baris {r.line}</span>
                        <span>·</span>
                        <span className="num">{r.date ?? "tanggal?"}</span>
                        <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold", STATUS[r.status].badge)}>
                          {STATUS[r.status].label}
                        </span>
                        {r.balance !== null && (
                          <span>
                            Saldo <Money value={r.balance} />
                          </span>
                        )}
                        {r.reference && <span className="break-all">Ref {r.reference}</span>}
                        <button
                          type="button"
                          aria-expanded={editing === i}
                          onClick={() => setEditing(editing === i ? null : i)}
                          className="-my-2 ml-auto min-h-[36px] max-md:min-h-[44px] px-2 font-bold text-primary hover:underline"
                        >
                          {editing === i ? "Selesai" : "Koreksi"}
                        </button>
                      </div>
                    </div>
                  </div>
                  {r.reasons.length > 0 && <div className="pl-8 text-xs text-muted">{r.reasons.join(" ")}</div>}
                  {editing === i && (
                    <div className="grid grid-cols-1 gap-2 pl-8 sm:grid-cols-2">
                      <div>
                        <span className="mb-1 block text-xs font-semibold text-muted">Tanggal</span>
                        <ModernDatePicker compact ariaLabel="Tanggal transaksi" value={r.date ?? ""} onChange={(v) => updateRow(i, { date: v || null })} />
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-muted">Nominal (Rp)</span>
                        <input
                          inputMode="numeric"
                          value={r.amount ? formatNominalInput(r.amount) : ""}
                          onChange={(e) => updateRow(i, { amount: Number(e.target.value.replace(/\D/g, "").slice(0, 12)) || null })}
                          className={inputClass + " num !py-2"}
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-muted">Deskripsi</span>
                        <input
                          value={r.description}
                          maxLength={200}
                          onChange={(e) => updateRow(i, { description: e.target.value })}
                          className={inputClass + " !py-2"}
                        />
                      </label>
                    </div>
                  )}
                  {r.status !== "error" || editing === i || r.reasons.every((x) => x.startsWith("Jenis")) ? (
                    <div className="grid grid-cols-1 gap-2 pl-8 sm:grid-cols-2">
                      <ModernSelect
                        compact
                        title="Pilih jenis transaksi"
                        ariaLabel="Jenis"
                        value={r.type ?? ""}
                        onChange={(v) => updateRow(i, { type: (v || null) as PreviewRow["type"] })}
                        placeholder="Pilih jenis?"
                        options={[
                          { value: "", label: "Pilih jenis?" },
                          { value: "expense", label: "Pengeluaran" },
                          { value: "income", label: "Pemasukan" },
                        ]}
                      />
                      <ModernSelect
                        compact
                        title="Pilih kategori transaksi"
                        ariaLabel="Kategori"
                        value={r.categoryId ?? ""}
                        onChange={(v) => updateRow(i, { categoryId: v || null }, true)}
                        placeholder="Pilih kategori?"
                        disabled={!r.type}
                        options={[
                          { value: "", label: "Pilih kategori?" },
                          ...rowCats.map((c) => ({
                            value: c.id,
                            label: c.parentName ? `${c.parentName} › ${c.name}` : c.name,
                          })),
                        ]}
                      />
                    </div>
                  ) : null}
                  {i in learn && r.categoryId && (
                    <label className="flex cursor-pointer items-center gap-2.5 pl-8 text-xs font-medium text-primary">
                      <input
                        type="checkbox"
                        checked={!!learn[i]}
                        onChange={(e) => setLearn((l) => ({ ...l, [i]: e.target.checked }))}
                      />
                      <span>
                        Selalu kategorikan &ldquo;{r.description.toLowerCase().split(/\s+/).slice(0, 2).join(" ")}&rdquo; seperti ini
                      </span>
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          {shown.length === 300 && (
            <p className="text-xs text-muted">Menampilkan 300 baris pertama untuk filter ini. Semua baris tetap ikut diproses.</p>
          )}
          {invalidIncluded.length > 0 && (
            <Alert tone="warn">{invalidIncluded.length} baris yang dicentang belum lengkap. Cek tanggal, deskripsi, nominal, jenis, dan kategorinya.</Alert>
          )}
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={() => setStep("pick")}>
              ← Kembali
            </Button>
            <Button
              className="flex-1"
              onClick={() => setStep("confirm")}
              disabled={included.length === 0 || invalidIncluded.length > 0}
            >
              Lanjut Konfirmasi ({included.length} transaksi) →
            </Button>
          </div>
        </div>
      )}

      {step === "confirm" && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-base font-extrabold text-text">Konfirmasi Simpan Bulk</h2>
            <p className="text-sm text-muted">
              <b>{included.length} transaksi</b> akan disimpan sekaligus ke wallet <b>{wallet?.name}</b>.
            </p>
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface p-3.5 text-sm">
              <div>
                <div className="text-xs font-medium text-muted">Total Pemasukan</div>
                <div className="mt-0.5 text-base font-extrabold text-income">
                  <Money value={totalIn} />
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted">Total Pengeluaran</div>
                <div className="mt-0.5 text-base font-extrabold text-expense">
                  <Money value={totalOut} />
                </div>
              </div>
            </div>
            <p className="text-xs text-muted">
              Tenang — seluruh baris disimpan secara atomik (berhasil semua atau batal semua). Jika ada kesalahan, kamu bisa <b>batalkan seluruh batch impor ini dalam 1 klik</b> dari halaman Riwayat Impor.
            </p>
          </Card>
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={() => setStep("preview")}>
              ← Kembali
            </Button>
            <Button className="flex-1" onClick={commit} disabled={pending}>
              {pending ? "Menyimpan..." : `Simpan ${included.length} Transaksi ✓`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "rounded-full border px-3 py-1.5 font-bold transition-all duration-200 active:scale-95 max-md:min-h-[44px]",
        on ? "border-primary bg-primary text-white shadow-xs" : "border-line bg-card text-muted hover:border-primary/40 hover:text-text",
      )}
    >
      {children}
    </button>
  );
}

function MappingForm({
  header,
  mapping,
  problems,
  onSubmit,
  pending,
  onBack,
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
    <Card className="space-y-4">
      <Alert tone="warn">Kolom file belum dikenali. Cocokkan kolom file dengan isian Kasfolio. {problems.join(" ")}</Alert>
      {header.map((h, i) => (
        <Field key={i} label={`Kolom "${h || `#${i + 1}`}"`}>
          <ModernSelect
            title={`Pemetaan kolom ${h || `#${i + 1}`}`}
            value={m[i] ?? "ignore"}
            onChange={(v) => setM({ ...m, [i]: v as ImportField })}
            options={(Object.keys(FIELD_LABEL) as ImportField[]).map((f) => ({
              value: f,
              label: FIELD_LABEL[f],
            }))}
          />
        </Field>
      ))}
      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={onBack}>
          ← Kembali
        </Button>
        <Button className="flex-1" onClick={() => onSubmit(m)} disabled={pending}>
          {pending ? "Membaca..." : "Pakai Pemetaan Ini →"}
        </Button>
      </div>
    </Card>
  );
}
