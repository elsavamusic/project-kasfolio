"use client";

import { CheckIcon } from "./icons";
import { cx } from "./ui";

export type StepItem = {
  id: number;
  shortTitle: string;
  title: string;
  description?: string;
  optional?: boolean;
};

/**
 * Komponen Stepper standar lintas alur multi-langkah (Tambah Wallet, Scan Struk, Impor).
 * Menampilkan progress bar, status aktif/selesai, judul ringkas di HP, dan panduan singkat langkah aktif.
 */
export function Stepper({
  steps,
  currentStep,
  onSelectStep,
  ariaLabel = "Tahapan pengisian",
}: {
  steps: StepItem[];
  currentStep: number;
  onSelectStep?: (stepId: number) => void;
  ariaLabel?: string;
}) {
  const currentIdx = Math.max(0, steps.findIndex((s) => s.id === currentStep));
  const activeStep = steps[currentIdx] ?? steps[0];
  const pct = Math.round(((currentIdx + 1) / Math.max(1, steps.length)) * 100);

  return (
    <div className="space-y-2.5">
      {/* Progress bar halus */}
      <div className="flex items-center justify-between text-[11px] font-bold text-muted">
        <span>
          Langkah {currentIdx + 1} dari {steps.length}
          {activeStep?.optional ? " · Opsional" : ""}
        </span>
        <span className="text-primary num">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Daftar langkah responsif */}
      <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={ariaLabel}>
        {steps.map((s, idx) => {
          const isActive = s.id === currentStep;
          const isDone = idx < currentIdx;
          const clickable = Boolean(onSelectStep);
          const Tag = clickable ? "button" : "div";
          return (
            <li key={s.id} className="min-w-0">
              <Tag
                {...(clickable ? { type: "button" as const, onClick: () => onSelectStep?.(s.id) } : {})}
                aria-current={isActive ? "step" : undefined}
                className={cx(
                  "flex w-full flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center text-[11px] font-bold outline-none transition sm:flex-row sm:justify-start sm:gap-2.5 sm:px-3 sm:text-left sm:text-xs",
                  clickable && "cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/30",
                  isActive
                    ? "border-primary bg-primary-soft text-primary shadow-[0_2px_10px_rgba(10,104,244,0.12)]"
                    : isDone
                      ? "border-income/30 bg-[#ECFDF5] text-income hover:border-income/60"
                      : "border-line bg-surface text-muted hover:border-primary/30 hover:text-text",
                )}
              >
                <span
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                    isActive ? "bg-primary text-white" : isDone ? "bg-income text-white" : "bg-line text-muted",
                  )}
                >
                  {isDone ? <CheckIcon size={13} /> : idx + 1}
                </span>
                <span className="w-full truncate sm:hidden">{s.shortTitle}</span>
                <span className="hidden min-w-0 flex-1 truncate sm:inline">{s.title}</span>
              </Tag>
            </li>
          );
        })}
      </ol>

      {activeStep?.description && (
        <p className="px-0.5 text-xs leading-relaxed text-muted">{activeStep.description}</p>
      )}
    </div>
  );
}
