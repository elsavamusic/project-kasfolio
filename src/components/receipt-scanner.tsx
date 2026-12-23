"use client";

import { useEffect, useMemo, useState } from "react";
import { saveTransactionAction } from "@/app/actions";
import type { BankId } from "@/lib/bank-source";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { readReceiptImageInBrowser } from "@/lib/receipt-ocr-browser";
import { buildStructuredReceiptSummary, parseReceiptText, type ParsedReceipt } from "@/lib/receipt-parser";
import { ArrowLeftIcon, ArrowRightIcon, CameraIcon, CheckIcon, CopyIcon, FileTextIcon, SparklesIcon, UploadIcon } from "./icons";
import { BankLogo, SupportedBanks } from "./bank-badge";
import { MiniTutorial } from "./mini-tutorial";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Stepper, type StepItem } from "./stepper";
import type { CategoryOption, WalletOption } from "./tx-form";
import { Alert, Button, Card, Field, cx, inputClass } from "./ui";
import { useSafeForm } from "./use-safe-form";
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

const SAMPLE_RECEIPT_TEXT = `BCA
Transfer Successful
07 Dec 2026 13:12:18
IDR 120,000.00
Beneficiary Name SITI AMINAH
Beneficiary Account 291-307-2804
Transaction Type Transfer to BCA Account
Source of Fund 531-0** - **89
Reference No. 9527120261207131218078TRF1852308468`;

const RECEIPT_LOGO: Record<string, BankId> = { BCA: "bca", SeaBank: "seabank" };

const STEPS: StepItem[] = [
  {
    id: 1,
    shortTitle: "Struk / Teks",
    title: "Struk / Teks",
    description: "Upload screenshot bukti transfer, foto dari kamera, atau tempel teks transaksi.",
  },
  {
    id: 2,
    shortTitle: "Detail",
    title: "Detail & Nominal",
    description: "Periksa nominal, tanggal, wallet, dan kategori. Kamu bisa langsung simpan atau lanjut tambah tujuan.",
  },
  {
    id: 3,
    shortTitle: "Tujuan",
    title: "Tujuan & Simpan",
    optional: true,
    description: "Opsional: tandai sumber uang & tujuan pemakaian sebelum disimpan ke catatan keuangan.",
  },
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
  const { state, pending, formProps, err, generalError } = useSafeForm(saveTransactionAction, { popupTitle: "Gagal Menyimpan Transaksi" });
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // Selain judul & catatan, semua field ada di Langkah 2: tampilkan langkah itu saat ditolak server.
  const [handled, setHandled] = useState(state);
  if (handled !== state) {
    setHandled(state);
    if (state.field) setStep(state.field === "description" || state.field === "notes" ? 3 : 2);
  }
  const [inputMode, setInputMode] = useState<"upload" | "paste">("upload");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [scanMeta, setScanMeta] = useState<ParsedReceipt | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Arah uang belum pasti dari struk: pengguna wajib memilih sebelum bisa menyimpan. */
  const [needsDirection, setNeedsDirection] = useState(false);

  // Detail transaksi (Step 2)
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

  // Metadata opsional (Step 3 — default kosong / bisa dilewati sepenuhnya)
  const [fundingSource, setFundingSource] = useState("");
  const [goalPurpose, setGoalPurpose] = useState("");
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
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const effectiveGoal = customGoal.trim()
    ? goalPurpose
      ? `${goalPurpose} (${customGoal.trim()})`
      : customGoal.trim()
    : goalPurpose;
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
        fundingSource: fundingSource || undefined,
        goalPurpose: effectiveGoal || undefined,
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
    setNeedsDirection(parsed.directionCertain === false);
    if (parsed.amount) setAmount(formatNominalInput(parsed.amount));
    if (parsed.date) setDate(parsed.date);
    if (parsed.time) setTime(parsed.time);
    setBeneficiaryName(parsed.beneficiaryName);
    setBeneficiaryAccount(parsed.beneficiaryAccount);
    setTransactionType(parsed.transactionType);
    setSourceOfFund(parsed.sourceOfFund);
    setReferenceNo(parsed.referenceNo);
    setRemarks(parsed.remarks);

    const matchedWallet = wallets.find((w) => w.name.toLowerCase().includes(parsed.bankProvider.toLowerCase()));
    if (matchedWallet) setWalletId(matchedWallet.id);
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
    setProgressLabel("Menyiapkan pembacaan struk...");

    const outcome = await readReceiptImageInBrowser(file, (pct, lbl) => {
      setProgress(pct);
      setProgressLabel(lbl);
    });
    setScanning(false);

    if (!outcome.ok) {
      setScanError(outcome.message);
      notifyPopup({ tone: "error", title: "Gagal Membaca Struk", message: outcome.message });
      return;
    }

    applyParsed(outcome.data);
    notifyPopup({
      tone: "success",
      title: `Struk ${outcome.data.bankProvider} Terbaca`,
      message: `${outcome.data.suggestedDescription} · Rp${(outcome.data.amount ?? 0).toLocaleString("id-ID")}. Periksa dulu detailnya sebelum disimpan.`,
    });
  }

  function onParsePastedText(customText?: string) {
    const src = (customText ?? pasteText).trim();
    if (!src) {
      const msg = "Tempel dulu teks bukti transfer dari m-BCA atau WhatsApp.";
      setScanError(msg);
      notifyPopup({ tone: "error", title: "Teks Masih Kosong", message: msg });
      return;
    }
    const parsed = parseReceiptText(src);
    if (!parsed.valid) {
      const msg = parsed.errorReason ?? "Teks tidak dikenali sebagai bukti transaksi.";
      setScanError(msg);
      notifyPopup({ tone: "error", title: "Format Teks Tidak Sesuai", message: msg });
      return;
    }
    applyParsed(parsed);
    notifyPopup({
      tone: "success",
      title: "Detail Transaksi Terbaca",
      message: `${parsed.suggestedDescription} · Rp${(parsed.amount ?? 0).toLocaleString("id-ID")}. Periksa lalu simpan.`,
    });
  }

  function handleStepSelect(nextId: number) {
    if (nextId === 3 && numericAmount <= 0) {
      notifyPopup({
        tone: "error",
        title: "Nominal Belum Diisi",
        message: "Isi nominal transaksi dulu di Langkah 2 sebelum lanjut.",
      });
      setStep(2);
      return;
    }
    setStep(nextId as 1 | 2 | 3);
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
        <p className="text-sm text-muted">Tambahkan minimal 1 wallet dulu sebelum mencatat struk.</p>
      </Card>
    );
  }

  // Tampil di langkah 2 dan 3, karena keduanya punya tombol simpan.
  const generalProblem = generalError("amount", "walletId", "categoryId", "date", "description", "notes");
  const saveProblem = generalProblem ? (
    <div className="space-y-2">
      <Alert>{generalProblem}</Alert>
      {state.duplicate === "similar" && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3 text-sm font-semibold">
          <input type="checkbox" name="allowSimilar" value="1" />
          <span>Ini transaksi yang berbeda, tetap simpan</span>
        </label>
      )}
    </div>
  ) : null;

  const label = (w: WalletOption) => (showWorkspace ? `${w.name} (${w.workspaceName})` : w.name);

  return (
    <div className="space-y-4">
      <MiniTutorial kind="receipt" />

      <Stepper steps={STEPS} currentStep={step} onSelectStep={handleStepSelect} ariaLabel="Tahapan scan struk" />

      {/* Ringkasan singkat saat di Langkah 2 / 3 */}
      {step > 1 && (numericAmount > 0 || beneficiaryName) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary-soft/50 px-3.5 py-2.5 text-xs animate-page-in">
          <div className="min-w-0 flex-1">
            <span className="font-extrabold text-[#0F172A]">{beneficiaryName || (direction === "income" ? "Pemasukan" : "Pengeluaran")}</span>
            <span className="mx-1.5 text-muted">·</span>
            <span className={cx("font-extrabold num", direction === "income" ? "text-income" : "text-expense")}>
              {direction === "income" ? "+" : "−"}Rp{numericAmount.toLocaleString("id-ID")}
            </span>
            {scanMeta && (
              <span className="ml-2 inline-flex items-center whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-primary border border-primary/20">
                {RECEIPT_LOGO[scanMeta.bankProvider] ? <BankLogo bank={RECEIPT_LOGO[scanMeta.bankProvider]} className="mr-1.5 h-3.5 w-auto" /> : null}
                Hasil OCR · {scanMeta.bankProvider}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="min-h-[44px] shrink-0 px-1 text-xs font-bold text-primary hover:underline"
          >
            Ganti Struk
          </button>
        </div>
      )}

      {/* LANGKAH 1: Struk / Teks */}
      <div className={step === 1 ? "animate-page-in" : "hidden"}>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#0F172A]">Upload Struk atau Tempel Teks</h2>
              <p className="text-xs text-muted">Diproses langsung di perangkatmu — gambar tidak dikirim ke server.</p>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setInputMode("upload")}
                className={cx(
                  "min-h-[44px] rounded-lg px-3 py-1.5 transition",
                  inputMode === "upload" ? "bg-primary text-white shadow-xs" : "text-muted hover:text-text",
                )}
              >
                Gambar
              </button>
              <button
                type="button"
                onClick={() => setInputMode("paste")}
                className={cx(
                  "min-h-[44px] rounded-lg px-3 py-1.5 transition",
                  inputMode === "paste" ? "bg-primary text-white shadow-xs" : "text-muted hover:text-text",
                )}
              >
                Tempel Teks
              </button>
            </div>
          </div>

          {inputMode === "upload" ? (
            <div className="space-y-3">
              <div className="rounded-2xl border-2 border-dashed border-primary/30 bg-primary-soft/30 p-5 text-center space-y-3">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-card text-primary shadow-xs">
                  <UploadIcon size={22} />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#0F172A]">Pilih Screenshot atau Foto Struk</div>
                  <SupportedBanks className="mt-2" />
                  <p className="mt-2 text-xs text-muted">Bisa juga Mandiri, BRI, GoPay, DANA, QRIS (PNG/JPG, maks. 10 MB)</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <label className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5">
                    <UploadIcon size={15} />
                    <span>Pilih dari Galeri</span>
                    <input type="file" accept="image/*" onChange={onImageChange} className="sr-only" />
                  </label>
                  <label className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-line border-b-[3px] border-b-[#CBD5E1] bg-card px-4 py-2 text-xs font-bold text-text transition hover:border-primary/40 hover:text-primary">
                    <CameraIcon size={15} />
                    <span>Ambil Foto</span>
                    <input type="file" accept="image/*" capture="environment" onChange={onImageChange} className="sr-only" />
                  </label>
                </div>
              </div>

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
                  <img src={previewUrl} alt="Pratinjau struk" className="h-16 w-14 rounded-xl border border-line object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#0F172A]">
                      {scanMeta ? `Terbaca (${scanMeta.bankProvider}) · Rp${(scanMeta.amount ?? 0).toLocaleString("id-ID")}` : "Gambar dipilih"}
                    </div>
                    <p className="truncate text-[11px] text-muted">
                      {scanMeta?.beneficiaryName || "Lanjut ke Langkah 2 untuk melengkapi detail."}
                    </p>
                  </div>
                  <label className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-bold text-primary hover:border-primary/40">
                    Ganti
                    <input type="file" accept="image/*" onChange={onImageChange} className="sr-only" />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={"Tempel teks bukti transfer dari m-BCA atau WhatsApp di sini..."}
                className={inputClass + " font-mono"}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  leftIcon={<SparklesIcon size={15} />}
                  onClick={() => onParsePastedText()}
                >
                  Baca &amp; Isi Otomatis
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<FileTextIcon size={14} />}
                  onClick={() => {
                    setPasteText(SAMPLE_RECEIPT_TEXT);
                    onParsePastedText(SAMPLE_RECEIPT_TEXT);
                  }}
                >
                  Coba Contoh Struk
                </Button>
              </div>
            </div>
          )}

          {scanError && <Alert tone="error">{scanError}</Alert>}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={() => {
                setInputMode("paste");
                setPasteText(SAMPLE_RECEIPT_TEXT);
                onParsePastedText(SAMPLE_RECEIPT_TEXT);
              }}
              className="min-h-[44px] text-xs font-bold text-primary hover:underline"
            >
              Lihat contoh struk BCA
            </button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              rightIcon={<ArrowRightIcon size={14} />}
              onClick={() => setStep(2)}
            >
              Isi Manual Saja
            </Button>
          </div>
        </Card>
      </div>

      {/* LANGKAH 2 & 3 (dalam satu <form> agar seluruh FormData tetap terjaga) */}
      <form {...formProps} className="space-y-4">
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <input type="hidden" name="mode" value={direction} />
        <input type="hidden" name="receipt" value="1" />
        <input type="hidden" name="referenceNo" value={referenceNo} />

        {/* LANGKAH 2: Detail & Nominal (semua field wajib ada di sini!) */}
        <div className={step === 2 ? "animate-page-in" : "hidden"}>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">Periksa Detail Transaksi</h2>
                <p className="text-xs text-muted">
                  {scanMeta ? "Hasil pembacaan otomatis — silakan ubah jika ada yang kurang tepat." : "Isi detail utama transaksi kamu."}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setDirection("expense");
                    setNeedsDirection(false);
                  }}
                  className={cx(
                    "min-h-[44px] rounded-lg px-3 py-1.5 transition",
                    direction === "expense" && !needsDirection ? "bg-expense text-white shadow-xs" : "text-muted hover:text-text",
                  )}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection("income");
                    setNeedsDirection(false);
                  }}
                  className={cx(
                    "min-h-[44px] rounded-lg px-3 py-1.5 transition",
                    direction === "income" && !needsDirection ? "bg-income text-white shadow-xs" : "text-muted hover:text-text",
                  )}
                >
                  Pemasukan
                </button>
              </div>
            </div>

            {saveProblem}
            {!!scanMeta?.reviewNotes?.length && <Alert tone="warn">{scanMeta.reviewNotes.join(" ")}</Alert>}

            <Field label="Nominal" error={err("amount")}>
              <div className="flex items-center rounded-2xl border border-line bg-surface px-4 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
                <span className={cx("text-lg font-extrabold", direction === "income" ? "text-income" : "text-expense")}>Rp</span>
                <input
                  name="amount"
                  inputMode="numeric"
                  required
                  value={amount}
                  onChange={(e) => setAmount(formatNominalInput(e.target.value))}
                  placeholder="0"
                  className="w-full bg-transparent px-2.5 py-3 text-2xl font-extrabold text-[#0F172A] outline-none num"
                />
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Wallet" error={err("walletId")}>
                <ModernSelect
                  name="walletId"
                  title="Pilih wallet"
                  value={walletId}
                  onChange={setWalletId}
                  options={wallets.map((w) => ({
                    value: w.id,
                    label: label(w),
                    hint: typeof w.balance === "number" ? `Saldo: ${formatRupiah(w.balance)}` : undefined,
                  }))}
                />
                {typeof activeWallet?.balance === "number" && (
                  <span className="mt-1 block text-xs font-semibold text-muted" data-amount>
                    Saldo saat ini: <b className="font-extrabold text-[#0F172A]">{formatRupiah(activeWallet.balance)}</b>
                  </span>
                )}
              </Field>
              <Field label="Kategori" error={err("categoryId")}>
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={direction === "income" ? "Nama Pengirim" : "Nama Penerima / Toko"} optional>
                <input
                  value={beneficiaryName}
                  onChange={(e) => setBeneficiaryName(e.target.value)}
                  placeholder="Contoh: SITI AMINAH"
                  className={inputClass + " font-semibold"}
                />
              </Field>
              <Field label={direction === "income" ? "Rekening Pengirim" : "Rekening Tujuan"} optional>
                <input
                  value={beneficiaryAccount}
                  onChange={(e) => setBeneficiaryAccount(e.target.value)}
                  placeholder="Contoh: 291-307-2804"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanggal" error={err("date")}>
                <ModernDatePicker name="date" title="Pilih Tanggal Struk" value={date} onChange={setDate} required />
              </Field>
              <Field label="Jam" optional>
                <input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass + " font-bold text-[#0F172A]"} />
              </Field>
            </div>

            {/* Aksi Langkah 2: bisa langsung Simpan atau lanjut tambah Tujuan (Opsional) */}
            <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="secondary" leftIcon={<ArrowLeftIcon size={15} />} onClick={() => setStep(1)}>
                Struk
              </Button>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  rightIcon={<ArrowRightIcon size={15} />}
                  onClick={() => handleStepSelect(3)}
                >
                  Tambah Tujuan (Opsional)
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={pending}
                  disabled={numericAmount <= 0 || needsDirection}
                  leftIcon={<CheckIcon size={16} />}
                >
                  Simpan Langsung
                </Button>
              </div>
            </div>
          </Card>
        </div>

        {/* LANGKAH 3: Tujuan & Catatan (100% Opsional — Ringkas & Terstruktur) */}
        <div className={step === 3 ? "space-y-4 animate-page-in" : "hidden"}>
          {/* Bagian A — Sumber Uang */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">Sumber Uang</h2>
                <p className="text-xs text-muted">Opsional — tandai uang ini berasal dari pos mana.</p>
              </div>
              {fundingSource && (
                <button type="button" onClick={() => setFundingSource("")} className="min-h-[44px] px-1 text-xs font-bold text-muted hover:text-expense">
                  Kosongkan
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {FUNDING_PRESETS.map((p) => {
                const active = fundingSource === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setFundingSource(active ? "" : p)}
                    className={cx(
                      "min-h-[44px] rounded-full border px-3.5 py-2 text-[13px] font-bold transition",
                      active
                        ? "border-primary bg-primary text-white shadow-xs"
                        : "border-line bg-surface text-muted hover:border-primary/40 hover:text-text",
                    )}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Bagian B — Uang Ini Digunakan Untuk Apa? */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">Uang ini digunakan untuk apa?</h2>
                <p className="text-xs text-muted">Opsional — membantu mengelompokkan tujuan pengeluaranmu.</p>
              </div>
              {goalPurpose && (
                <button type="button" onClick={() => setGoalPurpose("")} className="min-h-[44px] px-1 text-xs font-bold text-muted hover:text-expense">
                  Kosongkan
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {GOAL_PRESETS.map((g) => {
                const active = goalPurpose === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoalPurpose(active ? "" : g)}
                    className={cx(
                      "min-h-[44px] rounded-full border px-3.5 py-2 text-[13px] font-bold transition",
                      active
                        ? "border-income bg-income text-white shadow-xs"
                        : "border-line bg-surface text-muted hover:border-income/40 hover:text-text",
                    )}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Bagian C — Catatan Tambahan (Collapsible agar tampilan tetap ringan) */}
          <details className="rounded-2xl border border-line bg-card p-4">
            <summary className="cursor-pointer text-sm font-extrabold text-[#0F172A] max-md:min-h-[44px]">
              Catatan Tambahan &amp; Info Struk <span className="ml-1 text-xs font-semibold text-muted">(Opsional)</span>
            </summary>
            <div className="mt-4 space-y-3">
              <Field label="Nama Target / Goals Khusus" optional hint="Contoh: Kirim orang tua, DP rumah, stok usaha">
                <input
                  value={customGoal}
                  onChange={(e) => setCustomGoal(e.target.value)}
                  placeholder="Tulis nama target jika ada..."
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Jenis Transaksi" optional>
                  <input value={transactionType} onChange={(e) => setTransactionType(e.target.value)} placeholder="Transfer / QRIS" className={inputClass} />
                </Field>
                <Field label="Rekening Sumber Dana" optional>
                  <input value={sourceOfFund} onChange={(e) => setSourceOfFund(e.target.value)} placeholder="531-0**-**89" className={inputClass} />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Berita / Remarks" optional>
                  <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Catatan singkat" className={inputClass} />
                </Field>
                <Field label="No. Referensi" optional>
                  <input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Otomatis dari struk" className={inputClass + " font-mono"} />
                </Field>
              </div>
            </div>
          </details>

          {/* Bagian D — Ringkasan Sebelum Simpan */}
          <Card className="space-y-4 border-primary/25 bg-primary-soft/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-[#0F172A]">Ringkasan Sebelum Simpan</h2>
                <p className="text-xs text-muted">Akan langsung tercatat di Transaksi, Saldo Wallet, dan Ekspor CSV.</p>
              </div>
              <Button type="button" variant="outline" size="sm" leftIcon={<CopyIcon size={14} />} onClick={copySummary}>
                {copied ? "Tersalin" : "Salin Teks"}
              </Button>
            </div>

            <Field label="Judul Transaksi" error={err("description")}>
              <input
                name="description"
                maxLength={200}
                value={manualDesc ?? summary.description}
                onChange={(e) => setManualDesc(e.target.value)}
                className={inputClass + " !bg-card !font-bold"}
              />
            </Field>

            <Field label="Catatan Tersimpan" optional error={err("notes")}>
              <textarea
                name="notes"
                rows={2}
                maxLength={1000}
                value={manualNotes ?? summary.notes}
                onChange={(e) => setManualNotes(e.target.value)}
                className={inputClass + " !bg-card leading-relaxed"}
              />
            </Field>

            {saveProblem}

            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
              <Button type="button" variant="secondary" leftIcon={<ArrowLeftIcon size={15} />} onClick={() => setStep(2)}>
                Ubah Detail
              </Button>
              <Button
                type="submit"
                loading={pending}
                disabled={numericAmount <= 0 || needsDirection}
                leftIcon={<CheckIcon size={16} />}
                className="flex-1"
              >
                Simpan Transaksi
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
