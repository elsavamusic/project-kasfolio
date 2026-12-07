"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { saveTransactionAction, type ActionResult } from "@/app/actions";
import { readReceiptImageInBrowser } from "@/lib/receipt-ocr-browser";
import { buildStructuredReceiptSummary, parseReceiptText, type ParsedReceipt } from "@/lib/receipt-parser";
import { formatNominalInput } from "@/lib/money";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import type { CategoryOption, WalletOption } from "./tx-form";
import { Alert, Button, Card, Field, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

const FUNDING_PRESETS = [
  "Dari Gaji Bulanan",
  "Dari Tabungan",
  "Dari Kas Usaha",
  "Dari Bonus / Lainnya",
];

const GOAL_PRESETS = [
  "Kebutuhan Rumah Tangga",
  "Keluarga / Orang Tua",
  "Tabungan & Dana Darurat",
  "Jajan / Gaya Hidup",
  "Modal / Operasional Usaha",
  "Cicilan / Tagihan Rutin",
  "Target Goals Impian",
];

export function ReceiptScanner({
  wallets,
  categories,
  showWorkspace,
  defaultDate,
  defaultTime,
  idempotencyKey,
}: {
  wallets: WalletOption[];
  categories: CategoryOption[];
  showWorkspace?: boolean;
  defaultDate: string;
  defaultTime: string;
  idempotencyKey: string;
}) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveTransactionAction, {});
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [scanMeta, setScanMeta] = useState<ParsedReceipt | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Field terstruktur transaksi satuan
  const [direction, setDirection] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(defaultTime);
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [beneficiaryAccount, setBeneficiaryAccount] = useState("");
  const [transactionType, setTransactionType] = useState("");
  const [sourceOfFund, setSourceOfFund] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");

  // Peruntukan saldo & goals
  const [fundingSource, setFundingSource] = useState("Dari Gaji Bulanan");
  const [goalPurpose, setGoalPurpose] = useState("Kebutuhan Rumah Tangga");
  const [customGoal, setCustomGoal] = useState("");
  const [manualDesc, setManualDesc] = useState<string | null>(null);
  const [manualNotes, setManualNotes] = useState<string | null>(null);

  // Wallet & kategori
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const activeWallet = wallets.find((w) => w.id === walletId);
  const cats = useMemo(
    () => categories.filter((c) => c.kind === direction && c.workspaceId === activeWallet?.workspaceId),
    [categories, direction, activeWallet?.workspaceId],
  );
  const [categoryId, setCategoryId] = useState("");
  const selectedCat = cats.some((c) => c.id === categoryId) ? categoryId : (cats[0]?.id ?? "");

  useEffect(() => {
    if (state.error) {
      notifyPopup({ tone: "error", title: "Gagal Menyimpan Transaksi", message: state.error });
    }
  }, [state.error]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const effectiveGoal = customGoal.trim() ? `${goalPurpose} (${customGoal.trim()})` : goalPurpose;
  const numericAmount = Number(amount.replace(/[^\d]/g, "")) || 0;

  const summary = useMemo(
    () =>
      buildStructuredReceiptSummary({
        direction,
        amount: numericAmount,
        date,
        time,
        beneficiaryName,
        beneficiaryAccount,
        transactionType,
        sourceOfFund,
        referenceNo,
        remarks,
        fundingSource,
        goalPurpose: effectiveGoal,
      }),
    [
      direction,
      numericAmount,
      date,
      time,
      beneficiaryName,
      beneficiaryAccount,
      transactionType,
      sourceOfFund,
      referenceNo,
      remarks,
      fundingSource,
      effectiveGoal,
    ],
  );

  function applyParsed(parsed: ParsedReceipt) {
    setScanMeta(parsed);
    setScanError(null);
    setManualDesc(null);
    setManualNotes(null);
    setDirection(parsed.direction);
    if (parsed.amount) setAmount(formatNominalInput(parsed.amount));
    if (parsed.date) setDate(parsed.date);
    if (parsed.time) setTime(parsed.time);
    setBeneficiaryName(parsed.beneficiaryName);
    setBeneficiaryAccount(parsed.beneficiaryAccount);
    setTransactionType(parsed.transactionType);
    setSourceOfFund(parsed.sourceOfFund);
    setReferenceNo(parsed.referenceNo);
    setRemarks(parsed.remarks);

    // Otomatis pilih wallet yang namanya cocok dengan bank terdeteksi (mis. BCA)
    const matchedWallet = wallets.find((w) => w.name.toLowerCase().includes(parsed.bankProvider.toLowerCase()));
    if (matchedWallet) setWalletId(matchedWallet.id);
    // Pindah mulus ke Langkah 2 agar user langsung memeriksa detail transaksi di HP/Desktop
    setStep(2);
  }

  async function onImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setScanMeta(null);

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (file.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }

    setScanning(true);
    setProgress(5);
    setProgressLabel("Memulai pembacaan struk...");

    const outcome = await readReceiptImageInBrowser(file, (pct, lbl) => {
      setProgress(pct);
      setProgressLabel(lbl);
    });
    setScanning(false);

    if (!outcome.ok) {
      setScanError(outcome.message);
      notifyPopup({
        tone: "error",
        title: "Gagal Membaca Struk",
        message: outcome.message,
      });
      return;
    }

    applyParsed(outcome.data);
    notifyPopup({
      tone: "success",
      title: `Struk ${outcome.data.bankProvider} Berhasil Dibaca!`,
      message: `${outcome.data.suggestedDescription} · Rp${(outcome.data.amount ?? 0).toLocaleString("id-ID")}. Periksa detail & peruntukan goals di bawah lalu simpan.`,
    });
  }

  function onParsePastedText() {
    if (!pasteText.trim()) {
      const msg = "Tempel dulu teks bukti transfer dari m-BCA / WhatsApp.";
      setScanError(msg);
      notifyPopup({ tone: "error", title: "Teks Masih Kosong", message: msg });
      return;
    }
    const parsed = parseReceiptText(pasteText);
    if (!parsed.valid) {
      const msg = parsed.errorReason ?? "Teks tidak dikenali sebagai bukti transaksi.";
      setScanError(msg);
      notifyPopup({ tone: "error", title: "Format Teks Tidak Sesuai", message: msg });
      return;
    }
    applyParsed(parsed);
    notifyPopup({
      tone: "success",
      title: "Detail Transaksi Terbaca!",
      message: `${parsed.suggestedDescription} · Rp${(parsed.amount ?? 0).toLocaleString("id-ID")} otomatis terisi ke form.`,
    });
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary.shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (wallets.length === 0) {
    return (
      <Card className="text-center">
        <p className="mb-3 text-sm text-muted">Tambahkan minimal 1 wallet dulu sebelum mencatat struk satuan.</p>
      </Card>
    );
  }

  const label = (w: WalletOption) => (showWorkspace ? `${w.name} (${w.workspaceName})` : w.name);

  const stepsMeta = [
    { id: 1 as const, short: "Struk / Teks", title: "1. Struk / Teks", done: Boolean(scanMeta || numericAmount > 0) },
    { id: 2 as const, short: "Detail", title: "2. Detail & Nominal", done: numericAmount > 0 && step > 2 },
    { id: 3 as const, short: "Simpan", title: "3. Goals & Simpan", done: false },
  ];

  return (
    <div className="space-y-4">
      {/* Stepper Interaktif 3 Langkah (nyaman & rapi di layar HP maupun Desktop) */}
      <ol className="grid grid-cols-3 gap-2" aria-label="Tahapan scan struk">
        {stepsMeta.map((s) => {
          const isActive = step === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setStep(s.id)}
                className={cx(
                  "flex w-full flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center text-[11px] font-bold transition sm:flex-row sm:justify-start sm:gap-2 sm:px-3 sm:text-left sm:text-xs",
                  isActive
                    ? "border-primary bg-primary-soft text-primary shadow-[0_2px_10px_rgba(10,104,244,0.12)]"
                    : s.done
                      ? "border-income/30 bg-[#ECFDF5] text-income"
                      : "border-line bg-surface text-muted hover:border-primary/30 hover:text-text",
                )}
              >
                <span
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                    isActive ? "bg-primary text-white" : s.done ? "bg-income text-white" : "bg-line text-muted",
                  )}
                >
                  {s.done && !isActive ? "✓" : s.id}
                </span>
                <span className="sm:hidden">{s.short}</span>
                <span className="hidden truncate sm:inline">{s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Ringkasan Mini Melayang saat berada di Langkah 2 atau 3 */}
      {step > 1 && (numericAmount > 0 || beneficiaryName) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary-soft/50 px-3.5 py-2.5 text-xs animate-page-in">
          <div className="min-w-0 flex-1">
            <span className="font-extrabold text-text">{beneficiaryName || (direction === "income" ? "Pemasukan Satuan" : "Pengeluaran Satuan")}</span>
            <span className="mx-1.5 text-muted">·</span>
            <span className={cx("font-extrabold num", direction === "income" ? "text-income" : "text-expense")}>
              {direction === "income" ? "+" : "-"}Rp{numericAmount.toLocaleString("id-ID")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="shrink-0 text-[11px] font-bold text-primary hover:underline"
          >
            Ganti Struk
          </button>
        </div>
      )}

      {/* Langkah 1: Upload Gambar Bukti Transfer atau Tempel Teks */}
      <div className={step === 1 ? "animate-page-in" : "hidden"}>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-text">1. Upload Bukti Transfer / Struk Satuan</div>
            <p className="text-xs text-muted">
              100% dibaca otomatis di perangkatmu (myBCA, m-BCA, Mandiri, BRI, GoPay, QRIS) — gambar tidak dikirim ke server.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setInputMode("upload")}
              className={cx(
                "rounded-lg px-3 py-1.5 transition",
                inputMode === "upload" ? "bg-primary text-white shadow-xs" : "text-muted hover:text-text",
              )}
            >
              Upload Gambar
            </button>
            <button
              type="button"
              onClick={() => setInputMode("paste")}
              className={cx(
                "rounded-lg px-3 py-1.5 transition",
                inputMode === "paste" ? "bg-primary text-white shadow-xs" : "text-muted hover:text-text",
              )}
            >
              Tempel Teks
            </button>
          </div>
        </div>

        {inputMode === "upload" ? (
          <div className="space-y-3">
            <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-primary-soft/35 p-5 text-center transition hover:border-primary hover:bg-primary-soft/60">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-card text-primary shadow-xs transition-transform group-hover:scale-105">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              </span>
              <div>
                <div className="text-sm font-extrabold text-primary">Pilih Screenshot / Foto Bukti Transfer</div>
                <div className="mt-0.5 text-xs text-muted">PNG, JPG, WEBP (maks. 10 MB) · Otomatis isi nominal, penerima &amp; no. referensi</div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={onImageChange}
                className="sr-only"
              />
            </label>

            {scanning && (
              <div className="space-y-2 rounded-2xl border border-primary/25 bg-primary-soft/50 p-3.5 animate-page-in">
                <div className="flex items-center justify-between text-xs font-bold text-primary">
                  <span>{progressLabel || "Membaca struk..."}</span>
                  <span className="num">{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {previewUrl && !scanning && (
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Pratinjau struk" className="h-20 w-16 rounded-xl border border-line object-cover" />
                <div className="min-w-0 flex-1">
                  {scanMeta ? (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-extrabold text-income">
                          ✓ Terbaca · {scanMeta.bankProvider}
                        </span>
                        <span className="text-xs font-bold text-text">
                          Rp{(scanMeta.amount ?? 0).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-muted">
                        {scanMeta.beneficiaryName || scanMeta.suggestedDescription}
                        {scanMeta.referenceNo ? ` · Ref ${scanMeta.referenceNo.slice(0, 14)}…` : ""}
                      </p>
                    </>
                  ) : (
                    <div className="text-xs font-medium text-muted">Gambar dipilih. Kamu tetap bisa isi/koreksi detail manual di bawah.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"Tempel teks bukti transfer di sini, contoh:\nTransfer Successful\n07 Dec 2026 13:12:18\nIDR 120,000.00\nBeneficiary Name TITIK SURYAWATI\nBeneficiary Account 291-307-2804"}
              className={inputClass + " text-xs font-mono"}
            />
            <Button type="button" variant="secondary" onClick={onParsePastedText} className="w-full sm:w-auto">
              Baca &amp; Isi Otomatis ke Form →
            </Button>
          </div>
        )}

        {scanError && <Alert tone="error">{scanError}</Alert>}

        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <span className="text-[11px] text-muted">Tidak punya gambar struk?</span>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-primary transition hover:border-primary/40 hover:bg-primary-soft"
          >
            Isi Detail Manual →
          </button>
        </div>
      </Card>
      </div>

      {/* Langkah 2 & 3: Form Detail Transaksi Satuan + Peruntukan Gaji & Goals (tetap di dalam <form> agar FormData lengkap) */}
      <form action={action} className="space-y-4">
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <input type="hidden" name="mode" value={direction} />

        <div className={step === 2 ? "animate-page-in" : "hidden"}>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-text">2. Detail Transaksi &amp; Penerima</div>
              <p className="text-xs text-muted">Terisi otomatis dari struk — bisa kamu koreksi sebelum disimpan.</p>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setDirection("expense")}
                className={cx(
                  "rounded-lg px-3 py-1.5 transition",
                  direction === "expense" ? "bg-expense text-white shadow-xs" : "text-muted hover:text-text",
                )}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setDirection("income")}
                className={cx(
                  "rounded-lg px-3 py-1.5 transition",
                  direction === "income" ? "bg-income text-white shadow-xs" : "text-muted hover:text-text",
                )}
              >
                Pemasukan
              </button>
            </div>
          </div>

          {state.error && <Alert>{state.error}</Alert>}

          <Field label="Nominal" hint="Otomatis diformat pemisah ribuan titik (contoh: 2.000, 20.000, 120.000)">
            <div className="flex items-center rounded-2xl border border-line bg-surface px-4 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
              <span className={cx("text-lg font-extrabold", direction === "income" ? "text-income" : "text-expense")}>Rp</span>
              <input
                name="amount"
                inputMode="numeric"
                required
                value={amount}
                onChange={(e) => setAmount(formatNominalInput(e.target.value))}
                placeholder="0"
                className="w-full bg-transparent px-2.5 py-3 text-2xl font-extrabold text-text outline-none num"
              />
            </div>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={direction === "income" ? "Nama Pengirim" : "Nama Penerima / Merchant"}>
              <input
                value={beneficiaryName}
                onChange={(e) => setBeneficiaryName(e.target.value)}
                placeholder="Contoh: TITIK SURYAWATI"
                className={inputClass}
              />
            </Field>
            <Field label="Rekening / Nomor Tujuan (opsional)">
              <input
                value={beneficiaryAccount}
                onChange={(e) => setBeneficiaryAccount(e.target.value)}
                placeholder="Contoh: 291-307-2804"
                className={inputClass}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Jenis Transaksi (opsional)">
              <input
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value)}
                placeholder="Contoh: Transfer to BCA Account / QRIS"
                className={inputClass}
              />
            </Field>
            <Field label="Rekening Sumber Dana (opsional)">
              <input
                value={sourceOfFund}
                onChange={(e) => setSourceOfFund(e.target.value)}
                placeholder="Contoh: 531-0**-**89"
                className={inputClass}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Tanggal">
              <ModernDatePicker name="date" title="Pilih Tanggal Struk" value={date} onChange={setDate} required />
            </Field>
            <Field label="Jam">
              <input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass + " font-bold text-[#0F172A]"} />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Berita / Remarks (opsional)">
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Catatan singkat pada struk"
                className={inputClass}
              />
            </Field>
            <Field label="No. Referensi (opsional)">
              <input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Otomatis terisi dari struk"
                className={inputClass + " text-xs font-mono"}
              />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>
              ← Struk
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (numericAmount <= 0) {
                  notifyPopup({
                    tone: "error",
                    title: "Nominal Belum Diisi",
                    message: "Masukkan nominal transaksi dulu sebelum lanjut ke pemilihan goals & simpan.",
                  });
                  return;
                }
                setStep(3);
              }}
              className="flex-1 sm:flex-none sm:px-6"
            >
              Lanjut: Alokasi &amp; Simpan →
            </Button>
          </div>
        </Card>
        </div>

        {/* Langkah 3: Sumber Alokasi Saldo (dari Gaji / Usaha) & Peruntukan Goals */}
        <div className={step === 3 ? "animate-page-in" : "hidden"}>
        <Card className="space-y-4">
          <div>
            <div className="text-sm font-extrabold text-text">3. Sumber Saldo &amp; Peruntukan Goals</div>
            <p className="text-xs text-muted">
              Tandai transaksi ini mengambil pos saldo dari mana (mis. Gaji Bulanan) dan untuk tujuan/goals apa — otomatis ditulis ke teks catatan.
            </p>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-text/90">Sumber Alokasi Saldo</span>
            <div className="flex flex-wrap gap-1.5">
              {FUNDING_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFundingSource(p)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-xs font-bold transition",
                    fundingSource === p
                      ? "border-primary bg-primary text-white shadow-xs"
                      : "border-line bg-surface text-muted hover:border-primary/40 hover:text-text",
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-text/90">Peruntukan / Pos Goals</span>
            <div className="flex flex-wrap gap-1.5">
              {GOAL_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoalPurpose(g)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-xs font-bold transition",
                    goalPurpose === g
                      ? "border-income bg-income text-white shadow-xs"
                      : "border-line bg-surface text-muted hover:border-income/40 hover:text-text",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <Field label="Catatan Goals Spesifik (opsional)" hint="Contoh: Kirim bulanan orang tua, DP rumah, Belanja stok Elsava Picks">
            <input
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              placeholder="Tulis nama target/goals khusus jika ada..."
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Wallet Kasfolio">
              <ModernSelect
                name="walletId"
                title="Pilih wallet"
                value={walletId}
                onChange={setWalletId}
                options={wallets.map((w) => ({ value: w.id, label: label(w) }))}
              />
            </Field>
            <Field label="Kategori Laporan">
              <ModernSelect
                name="categoryId"
                title="Pilih kategori"
                value={selectedCat}
                onChange={setCategoryId}
                required
                placeholder="Pilih kategori"
                options={[
                  { value: "", label: "Pilih kategori" },
                  ...cats.map((c) => ({
                    value: c.id,
                    label: c.parentName ? `${c.parentName} › ${c.name}` : c.name,
                  })),
                ]}
              />
            </Field>
          </div>

          {/* Data yang Masuk ke Catatan Keuangan & Dashboard + Preview Share */}
          <div className="space-y-3 rounded-2xl border border-primary/25 bg-primary-soft/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                  Masuk ke Catatan Keuangan &amp; Dashboard
                </span>
                <p className="text-[11px] text-muted">
                  Tersimpan otomatis ke daftar Transaksi, saldo Wallet, Barometer Beranda, dan Laporan CSV bulanan.
                </p>
              </div>
              <button
                type="button"
                onClick={copySummary}
                className="rounded-lg border border-primary/25 bg-card px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-white"
              >
                {copied ? "✓ Tersalin!" : "Salin Teks"}
              </button>
            </div>

            <Field label="Judul di Catatan Transaksi">
              <input
                name="description"
                maxLength={200}
                value={manualDesc ?? summary.description}
                onChange={(e) => setManualDesc(e.target.value)}
                className={inputClass + " !bg-card !text-sm !font-semibold"}
              />
            </Field>

            <Field label="Isi Catatan & Peruntukan Goals (tersimpan di Laporan & Ekspor CSV)">
              <textarea
                name="notes"
                rows={3}
                maxLength={1000}
                value={manualNotes ?? summary.notes}
                onChange={(e) => setManualNotes(e.target.value)}
                className={inputClass + " !bg-card !text-xs leading-relaxed"}
              />
            </Field>

            <div className="rounded-xl border border-line bg-card/85 p-3">
              <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
                Pratinjau Teks Siap Share (WhatsApp / Arsip)
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-text">
                {summary.shareText}
              </pre>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <Button type="button" variant="secondary" onClick={() => setStep(2)} className="sm:w-auto">
              ← Ubah Detail
            </Button>
            <Button type="submit" disabled={pending || numericAmount <= 0} className="flex-1 py-3.5">
              {pending ? "Menyimpan ke Catatan Keuangan..." : "✓ Simpan ke Catatan Keuangan & Dashboard"}
            </Button>
          </div>
        </Card>
        </div>
      </form>
    </div>
  );
}
