"use client";
import { useActionState, useEffect, useState } from "react";
import { adjustWalletAction, saveWalletAction, type ActionResult } from "@/app/actions";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { ModernDatePicker } from "./modern-date-picker";
import { ModernSelect } from "./modern-select";
import { Alert, Button, Field, WALLET_TYPE_LABEL, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

const COLORS = ["#0A68F4", "#059669", "#E11D48", "#F59E0B", "#7C3AED", "#0EA5E9", "#EC4899", "#475569"];

const QUICK_NAMES: Record<string, string[]> = {
  bank: ["BCA", "Mandiri", "BRI", "BNI", "SeaBank", "Bank Jago"],
  ewallet: ["DANA", "GoPay", "ShopeePay", "OVO", "LinkAja"],
  cash: ["Dompet Cash", "Kas Laci", "Uang Harian"],
  savings: ["Tabungan Dana Darurat", "Tabungan Rumah", "Deposito"],
  investment: ["Bibit / Reksadana", "Saham", "Emas Digital"],
  credit: ["Kartu Kredit BCA", "Kartu Kredit Mandiri", "PayLater"],
  other: ["Kas Lainnya", "Simpanan Khusus"],
};

const TYPE_DESCRIPTIONS: Record<string, string> = {
  bank: "Rekening tabungan atau giro bank",
  ewallet: "Dompet digital harian (DANA, GoPay, dll.)",
  cash: "Uang tunai di dompet atau laci usaha",
  savings: "Tabungan khusus & dana darurat",
  investment: "Reksadana, saham, emas, obligasi",
  credit: "Kartu kredit (saldo awal boleh minus)",
  other: "Penyimpanan uang lainnya",
};

function TypeSvg({ type }: { type: string }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (type) {
    case "bank":
      return (
        <svg {...props}>
          <path d="M3 22h18" />
          <path d="M6 18v-7M10 18v-7M14 18v-7M18 18v-7" />
          <polygon points="12 2 20 7 4 7" />
        </svg>
      );
    case "ewallet":
      return (
        <svg {...props}>
          <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
          <path d="M12 18h.01" />
        </svg>
      );
    case "cash":
      return (
        <svg {...props}>
          <rect width="20" height="12" x="2" y="6" rx="2" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case "savings":
      return (
        <svg {...props}>
          <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z" />
        </svg>
      );
    case "investment":
      return (
        <svg {...props}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case "credit":
      return (
        <svg {...props}>
          <rect width="20" height="14" x="2" y="5" rx="2" />
          <line x1="2" x2="22" y1="10" y2="10" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
      );
  }
}

export function WalletForm({
  workspaces,
  initial,
  defaultDate,
}: {
  workspaces: Array<{ id: string; name: string }>;
  defaultDate: string;
  initial?: {
    id: string;
    name: string;
    walletType: string;
    openingBalance: number;
    openingDate: string;
    includeInTotal: boolean;
    color: string;
    notes: string | null;
    workspaceId: string;
  };
}) {
  const isEdit = Boolean(initial);
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveWalletAction, {});
  const [step, setStep] = useState<1 | 2 | 3>(isEdit ? 2 : 1);
  const [walletType, setWalletType] = useState(initial?.walletType ?? "bank");
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [namePreview, setNamePreview] = useState(initial?.name ?? "");
  const [workspaceId, setWorkspaceId] = useState(initial?.workspaceId ?? workspaces[0]?.id ?? "");
  const [openingVal, setOpeningVal] = useState(
    initial ? formatNominalInput(initial.openingBalance, { allowNegative: true }) : "",
  );
  const [openingDate, setOpeningDate] = useState(initial?.openingDate ?? defaultDate);
  const [includeInTotal, setIncludeInTotal] = useState(initial?.includeInTotal ?? true);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  useEffect(() => {
    if (state.error) {
      notifyPopup({ tone: "error", title: "Wallet Belum Bisa Disimpan", message: state.error });
    }
  }, [state]);

  const err = (f: string) => (state.field === f ? state.error : undefined);
  const parsedOpening = (() => {
    const clean = openingVal.replace(/\./g, "").trim();
    if (!clean || clean === "-") return 0;
    const n = Number(clean);
    return Number.isFinite(n) ? n : 0;
  })();
  const wsName = workspaces.find((w) => w.id === workspaceId)?.name ?? workspaces[0]?.name ?? "Pribadi";

  function goToReview() {
    if (!namePreview.trim()) {
      notifyPopup({
        tone: "error",
        title: "Nama Wallet Wajib Diisi",
        message: "Masukkan nama wallet terlebih dahulu (contoh: BCA, DANA, atau Dompet Cash).",
      });
      return;
    }
    setStep(3);
  }

  return (
    <form action={action} className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="walletType" value={walletType} />
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      {state.error && !state.field && <Alert>{state.error}</Alert>}

      {/* 3-Step Visual Stepper untuk mode Tambah Wallet Baru */}
      {!isEdit && (
        <ol className="grid grid-cols-3 gap-2" aria-label="Langkah tambah wallet">
          {(
            [
              { id: 1 as const, short: "Jenis", title: "1. Jenis Wallet" },
              { id: 2 as const, short: "Info & Saldo", title: "2. Info & Saldo" },
              { id: 3 as const, short: "Tinjau", title: "3. Tinjau & Simpan" },
            ]
          ).map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (s.id === 3) goToReview();
                    else setStep(s.id);
                  }}
                  className={cx(
                    "flex w-full flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center text-[11px] font-bold transition sm:flex-row sm:justify-start sm:gap-2 sm:px-3 sm:text-left sm:text-xs",
                    active
                      ? "border-primary bg-primary-soft text-primary shadow-[0_2px_10px_rgba(10,104,244,0.12)]"
                      : done
                        ? "border-income/30 bg-[#ECFDF5] text-income"
                        : "border-line bg-surface text-muted hover:border-primary/30 hover:text-text",
                  )}
                >
                  <span
                    className={cx(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                      active ? "bg-primary text-white" : done ? "bg-income text-white" : "bg-line text-muted",
                    )}
                  >
                    {done ? "✓" : s.id}
                  </span>
                  <span className="sm:hidden">{s.short}</span>
                  <span className="hidden truncate sm:inline">{s.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* Live Preview Kartu Wallet */}
      <div className="flex items-center justify-between gap-3.5 rounded-2xl border border-line bg-card p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs transition-colors"
            style={{ background: color }}
          >
            <TypeSvg type={walletType} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-base font-extrabold text-[#0F172A]">{namePreview.trim() || "Nama Wallet Baru"}</div>
            <div className="text-xs font-semibold text-muted">
              {WALLET_TYPE_LABEL[walletType] ?? "Bank"} · {wsName}
            </div>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Saldo awal</div>
          <div className={cx("text-base font-extrabold num", parsedOpening < 0 ? "text-expense" : "text-[#0F172A]")}>
            {formatRupiah(parsedOpening)}
          </div>
        </div>
      </div>

      {/* LANGKAH 1: Pilih Jenis Wallet (tampil di Step 1 untuk Baru, atau langsung di Edit) */}
      <div className={!isEdit && step !== 1 ? "hidden" : "space-y-4 animate-page-in"}>
        <div className="rounded-2xl border border-line bg-card p-4 space-y-3">
          <div>
            <div className="text-sm font-extrabold text-[#0F172A]">
              {isEdit ? "Jenis Wallet" : "Langkah 1 — Pilih Jenis Wallet"}
            </div>
            <p className="text-xs text-muted">Pilih kategori tempat penyimpanan uang yang sesuai.</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Object.entries(WALLET_TYPE_LABEL).map(([v, l]) => {
              const selected = walletType === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setWalletType(v)}
                  className={cx(
                    "flex items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99]",
                    selected
                      ? "border-primary bg-primary-soft/75 ring-2 ring-primary/20"
                      : "border-line bg-surface/60 hover:border-primary/35 hover:bg-card",
                  )}
                >
                  <span
                    className={cx(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl transition",
                      selected ? "bg-primary text-white" : "bg-card text-muted border border-line",
                    )}
                  >
                    <TypeSvg type={v} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={cx("text-sm font-extrabold", selected ? "text-primary" : "text-[#0F172A]")}>{l}</div>
                    <div className="truncate text-[11px] text-muted">{TYPE_DESCRIPTIONS[v]}</div>
                  </div>
                  {selected && (
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-extrabold text-white">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!isEdit && (
            <div className="pt-1">
              <Button type="button" onClick={() => setStep(2)} className="w-full">
                Lanjut: Isi Nama &amp; Saldo Awal →
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* LANGKAH 2: Informasi Wallet & Saldo Awal */}
      <div className={!isEdit && step !== 2 ? "hidden" : "space-y-4 animate-page-in"}>
        <div className="rounded-2xl border border-line bg-card p-4 space-y-4">
          {!isEdit && (
            <div>
              <div className="text-sm font-extrabold text-[#0F172A]">Langkah 2 — Informasi &amp; Saldo Awal</div>
              <p className="text-xs text-muted">Isi nama wallet, nominal saldo saat ini, dan tanggal awal pencatatan.</p>
            </div>
          )}

          <Field label="Nama wallet" error={err("name")} hint="Pilih cepat di bawah atau ketik nama bebas">
            <input
              name="name"
              required
              maxLength={50}
              value={namePreview}
              onChange={(e) => setNamePreview(e.target.value)}
              placeholder="Contoh: BCA Utama atau DANA"
              className={inputClass + " font-bold text-[#0F172A]"}
            />
            {!isEdit && QUICK_NAMES[walletType] && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_NAMES[walletType].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNamePreview(preset)}
                    className={cx(
                      "rounded-full border px-3 py-1 text-xs font-bold transition",
                      namePreview === preset
                        ? "border-primary bg-primary text-white"
                        : "border-line bg-surface text-muted hover:border-primary/40 hover:text-primary",
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            )}
          </Field>

          {!isEdit && workspaces.length > 1 && (
            <Field label="Buku Keuangan (Workspace)">
              <ModernSelect
                title="Pilih buku / workspace"
                value={workspaceId}
                onChange={setWorkspaceId}
                options={workspaces.map((w) => ({ value: w.id, label: w.name }))}
              />
            </Field>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Saldo awal" error={err("openingBalance")} hint="Otomatis pemisah titik (mis. 2.000, 100.000)">
              <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
                <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
                <input
                  name="openingBalance"
                  inputMode="numeric"
                  value={openingVal}
                  onChange={(e) => setOpeningVal(formatNominalInput(e.target.value, { allowNegative: true }))}
                  placeholder="0"
                  className="w-full bg-transparent px-2 py-3 text-base font-extrabold text-[#0F172A] outline-none placeholder:font-semibold placeholder:text-muted/60 num"
                />
              </div>
            </Field>

            <Field label="Per tanggal" error={err("openingDate")}>
              <ModernDatePicker
                name="openingDate"
                title="Pilih Tanggal Saldo Awal"
                value={openingDate}
                onChange={setOpeningDate}
                required
              />
            </Field>
          </div>

          <fieldset>
            <legend className="mb-2 text-[13px] font-semibold text-text/90">Warna identitas</legend>
            <div className="flex flex-wrap gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Pilih warna ${c}`}
                  className={cx(
                    "size-9 rounded-full transition active:scale-90",
                    color === c ? "ring-2 ring-primary ring-offset-2" : "opacity-80 hover:opacity-100",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-semibold text-text">
            <input
              type="checkbox"
              name="includeInTotal"
              checked={includeInTotal}
              onChange={(e) => setIncludeInTotal(e.target.checked)}
              className="size-4 accent-primary"
            />
            <span>Hitung di total saldo Beranda &amp; Wallet</span>
          </label>

          <Field label="Keterangan / No. Rekening singkat (opsional)">
            <textarea
              name="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: BCA 5310****89 · Rekening gaji utama"
              className={inputClass}
            />
          </Field>

          {isEdit ? (
            <Button type="submit" disabled={pending} className="w-full py-3.5">
              {pending ? "Menyimpan perubahan..." : "✓ Simpan Perubahan Wallet"}
            </Button>
          ) : (
            <div className="flex items-center justify-between gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                ← Jenis
              </Button>
              <Button type="button" onClick={goToReview} className="flex-1">
                Lanjut: Tinjau &amp; Simpan →
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* LANGKAH 3: Tinjau & Simpan (hanya untuk Tambah Wallet Baru) */}
      {!isEdit && (
        <div className={step === 3 ? "space-y-4 animate-page-in" : "hidden"}>
          <div className="rounded-2xl border border-primary/25 bg-card p-5 space-y-4 shadow-[0_4px_16px_rgba(10,104,244,0.06)]">
            <div>
              <div className="text-sm font-extrabold text-[#0F172A]">Langkah 3 — Tinjau &amp; Simpan Wallet</div>
              <p className="text-xs text-muted">Pastikan informasi wallet sudah benar. Saldo akan langsung masuk ke Total Saldo Seluruh Wallet.</p>
            </div>

            <dl className="divide-y divide-line rounded-2xl border border-line bg-surface/60 px-4 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Nama Wallet</dt>
                <dd className="font-extrabold text-[#0F172A]">{namePreview.trim() || "—"}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Jenis</dt>
                <dd className="font-bold text-[#0F172A]">{WALLET_TYPE_LABEL[walletType] ?? walletType}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Buku Keuangan</dt>
                <dd className="font-bold text-[#0F172A]">{wsName}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Saldo Awal</dt>
                <dd className={cx("text-base font-extrabold num", parsedOpening < 0 ? "text-expense" : "text-[#0F172A]")}>
                  {formatRupiah(parsedOpening)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Per Tanggal</dt>
                <dd className="font-bold text-[#0F172A] num">{openingDate}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-xs font-semibold text-muted">Masuk Total Saldo</dt>
                <dd className="font-bold text-income">{includeInTotal ? "Ya, dihitung" : "Tidak (terpisah)"}</dd>
              </div>
              {notes.trim() && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-xs font-semibold text-muted">Keterangan</dt>
                  <dd className="truncate font-semibold text-text">{notes.trim()}</dd>
                </div>
              )}
            </dl>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
              <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                ← Ubah Info
              </Button>
              <Button type="submit" disabled={pending} className="flex-1 py-3.5">
                {pending ? "Menyimpan Wallet..." : "✓ Simpan Wallet Sekarang"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export function AdjustForm({ walletId }: { walletId: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(adjustWalletAction, {});
  const [actualVal, setActualVal] = useState("");
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="walletId" value={walletId} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
      <Field label="Saldo sebenarnya (sesuai mutasi/dompet)">
        <div className="flex items-center rounded-xl border border-line bg-surface px-3.5 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
          <span className="text-sm font-extrabold text-[#0F172A]">Rp</span>
          <input
            name="actualBalance"
            inputMode="numeric"
            required
            value={actualVal}
            onChange={(e) => setActualVal(formatNominalInput(e.target.value, { allowNegative: true }))}
            placeholder="0"
            className="w-full bg-transparent px-2 py-3 text-base font-extrabold text-[#0F172A] outline-none num"
          />
        </div>
      </Field>
      <Field label="Alasan" hint="Wajib, contoh: selisih setelah cek mutasi">
        <input name="reason" required maxLength={200} className={inputClass} />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Menyesuaikan..." : "Sesuaikan saldo"}
      </Button>
    </form>
  );
}
