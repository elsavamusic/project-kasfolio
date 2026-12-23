"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatNominalInput, formatRupiah } from "@/lib/money";
import { AnimatedCurrency } from "./financial-amount";
import { ArrowRightIcon, CheckIcon, TrashIcon } from "./icons";
import { Button, Card, Field, cx, inputClass } from "./ui";
import { notifyPopup } from "./validation-popup";

const PRESETS = [3_500_000, 5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000];
const LABEL_PRESETS = ["Gaji Bulanan", "Gaji + Usaha", "Uang Belanja Rumah Tangga", "Target Omzet Usaha"];

export function SalaryTargetForm({ userId }: { userId: string }) {
  const storageKey = `kasfolio:salary:${userId}`;
  const [salaryInput, setSalaryInput] = useState("");
  const [labelInput, setLabelInput] = useState("Gaji Bulanan");
  const [savedAmount, setSavedAmount] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { amount?: number; label?: string };
        if (parsed.amount && parsed.amount > 0) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setSavedAmount(parsed.amount);
          setSalaryInput(formatNominalInput(parsed.amount));
        }
        if (parsed.label) setLabelInput(parsed.label);
      }
    } catch {}
  }, [storageKey]);

  const numeric = Number(salaryInput.replace(/\D/g, "")) || 0;
  const needs50 = Math.round(numeric * 0.5);
  const wants30 = Math.round(numeric * 0.3);
  const saving20 = Math.round(numeric * 0.2);
  const safeMax70 = Math.round(numeric * 0.7);
  const safeDaily = Math.round(safeMax70 / 30);

  function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (numeric <= 0) {
      notifyPopup({
        tone: "error",
        title: "Nominal Belum Diisi",
        message: "Masukkan nominal gaji atau penghasilan bulanan lebih dari Rp0.",
      });
      return;
    }
    const label = labelInput.trim() || "Gaji Bulanan";
    try {
      localStorage.setItem(storageKey, JSON.stringify({ amount: numeric, label }));
    } catch {}
    setSavedAmount(numeric);
    notifyPopup({
      tone: "success",
      title: "Target Gaji Tersimpan!",
      message: `${label} (${formatRupiah(numeric)}) kini tampil otomatis di indikator Beranda.`,
    });
  }

  function onClear() {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setSavedAmount(0);
    setSalaryInput("");
    notifyPopup({
      tone: "success",
      title: "Target Gaji Dihapus",
      message: "Indikator Beranda kini memakai pemasukan aktual bulan berjalan saja.",
    });
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-[#0F172A]">Atur Penghasilan / Gaji Bulanan</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Nominal ini dipakai sebagai patokan di <b>Beranda</b> untuk memantau realisasi pemasukan, batas aman pengeluaran, dan target tabungan bulananmu.
          </p>
        </div>

        <form onSubmit={onSave} className="space-y-4">
          <Field label="Nominal Gaji / Penghasilan per Bulan" hint="Otomatis diformat titik ribuan (contoh: 7.500.000)">
            <div className="flex items-center rounded-2xl border border-line bg-surface px-4 transition focus-within:border-primary focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/12">
              <span className="text-lg font-extrabold text-primary">Rp</span>
              <input
                inputMode="numeric"
                required
                value={salaryInput}
                onChange={(e) => setSalaryInput(formatNominalInput(e.target.value))}
                placeholder="7.500.000"
                className="w-full bg-transparent px-2.5 py-3.5 text-2xl font-extrabold text-[#0F172A] outline-none placeholder:text-muted/50 num"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setSalaryInput(formatNominalInput(v))}
                  className={cx(
                    "min-h-[44px] rounded-full border px-3.5 py-1 text-[13px] font-bold transition",
                    numeric === v
                      ? "border-primary bg-primary text-white"
                      : "border-line bg-surface text-muted hover:border-primary/40 hover:text-primary",
                  )}
                >
                  {v / 1_000_000} jt
                </button>
              ))}
            </div>
          </Field>

          <Field label="Nama / Sumber Penghasilan" optional>
            <input
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              maxLength={60}
              placeholder="Contoh: Gaji Bulanan"
              className={inputClass + " font-semibold"}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LABEL_PRESETS.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setLabelInput(lbl)}
                  className={cx(
                    "min-h-[44px] rounded-full border px-3.5 py-1 text-[13px] font-bold transition",
                    labelInput === lbl
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-line bg-surface text-muted hover:border-primary/40 hover:text-text",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </Field>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="submit" leftIcon={<CheckIcon size={16} />} className="flex-1 sm:flex-none sm:px-6">
              Simpan Target Gaji
            </Button>
            {savedAmount > 0 && (
              <Button type="button" variant="outline" leftIcon={<TrashIcon size={15} />} onClick={onClear}>
                Hapus Target
              </Button>
            )}
          </div>
        </form>
      </Card>

      {/* Preview Output Alokasi 50 / 30 / 20 */}
      {numeric > 0 && (
        <Card className="space-y-4 border-primary/20 bg-gradient-to-br from-white to-primary-soft/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-primary">Pratinjau Alokasi Sehat 50 / 30 / 20</div>
              <p className="text-xs text-muted">Pembagian ideal dari penghasilan <b>{formatRupiah(numeric)}</b> / bulan</p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-soft px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-white max-md:min-h-[44px]"
            >
              <span>Lihat di Beranda</span>
              <ArrowRightIcon size={14} />
            </Link>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line">
            <div className="bg-primary" style={{ width: "50%" }} />
            <div className="bg-[#F59E0B]" style={{ width: "30%" }} />
            <div className="bg-income" style={{ width: "20%" }} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-card p-3.5">
              <div className="text-xs font-bold text-primary">50% Kebutuhan Pokok</div>
              <div className="mt-1 text-lg font-extrabold text-[#0F172A]"><AnimatedCurrency value={needs50} type="neutral" inheritColor /></div>
              <div className="mt-0.5 text-[11px] text-muted">Makan, rumah tangga, listrik, transport</div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-3.5">
              <div className="text-xs font-bold text-[#D97706]">30% Gaya Hidup</div>
              <div className="mt-1 text-lg font-extrabold text-[#0F172A]"><AnimatedCurrency value={wants30} type="neutral" inheritColor /></div>
              <div className="mt-0.5 text-[11px] text-muted">Jajan, hiburan, belanja non-primer</div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-3.5">
              <div className="text-xs font-bold text-income">20% Tabungan &amp; Goals</div>
              <div className="mt-1 text-lg font-extrabold"><AnimatedCurrency value={saving20} type="profit" /></div>
              <div className="mt-0.5 text-[11px] text-muted">Dana darurat, investasi, modal usaha</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-3.5">
              <div className="text-xs font-semibold text-muted">Batas Aman Pengeluaran (≤70%)</div>
              <div className="mt-1 text-base font-extrabold text-[#0F172A]"><AnimatedCurrency value={safeMax70} type="neutral" inheritColor /> / bulan</div>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-3.5">
              <div className="text-xs font-semibold text-muted">Batas Belanja Harian Sehat</div>
              <div className="mt-1 text-base font-extrabold"><AnimatedCurrency value={safeDaily} type="transfer" /> <span className="text-xs font-semibold text-muted">/ hari</span></div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
