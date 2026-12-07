import { formatRupiah } from "@/lib/money";
import { BackButton } from "./back-button";
import { SpinnerIcon } from "./icons";

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-line bg-card p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]", className)}>{children}</div>;
}

/**
 * Header halaman standar di seluruh Kasfolio:
 * - Tombol Kembali diletakkan rapi pada baris sendiri di atas judul agar tidak pernah bertabrakan di HP/Desktop.
 * - Judul bebas wrap dengan jelas dan aksi kanan selalu sejajar vertikal.
 */
export function PageHeader({
  title,
  subtitle,
  back,
  confirmUnsaved = false,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  confirmUnsaved?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-5 space-y-2.5">
      {back && (
        <div>
          <BackButton href={back} confirmUnsaved={confirmUnsaved} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-muted sm:text-sm">{subtitle}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
    </header>
  );
}

export function Money({ value, sign, className }: { value: number; sign?: boolean; className?: string }) {
  return <span className={cx("num", className)}>{formatRupiah(value, { sign })}</span>;
}

/** Warna nominal: hijau masuk, merah keluar, biru transfer, ungu refund, abu penyesuaian. */
export function TxAmount({ type, signed }: { type: string; signed: number }) {
  if (type === "transfer_in" || type === "transfer_out") {
    return <Money value={signed} sign className="font-bold text-primary" />;
  }
  if (type === "refund") {
    return <Money value={signed} sign className="font-bold text-[#7C3AED]" />;
  }
  if (type === "adjustment" || type === "opening") {
    return <Money value={signed} sign className="font-bold text-muted" />;
  }
  const color = signed >= 0 ? "text-income" : "text-expense";
  return <Money value={signed} sign className={cx("font-bold", color)} />;
}

export const inputClass =
  "w-full appearance-none rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-[#0F172A] outline-none transition placeholder:text-muted/70 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/12";

export function Field({
  label,
  optional,
  error,
  hint,
  children,
}: {
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-text/90">
        <span>{label}</span>
        {optional && <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted">Opsional</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs leading-relaxed text-muted">{hint}</span>}
      {error && <span className="mt-1.5 block text-xs font-semibold text-expense">{error}</span>}
    </label>
  );
}

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md";

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}) {
  const styles: Record<ButtonVariant, string> = {
    primary:
      "border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_4px_14px_rgba(10,104,244,0.26)] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(10,104,244,0.34)] active:translate-y-[1px] active:border-b-0",
    secondary:
      "border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface text-text shadow-[0_1px_4px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[1px] active:border-b",
    outline:
      "border border-primary/35 bg-card text-primary hover:bg-primary-soft active:scale-[0.98]",
    ghost:
      "text-primary hover:bg-primary-soft active:scale-[0.98]",
    danger:
      "border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense text-white shadow-[0_4px_14px_rgba(225,29,72,0.24)] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(225,29,72,0.34)] active:translate-y-[1px] active:border-b-0",
    success:
      "border-b-[3px] border-[#047857] bg-gradient-to-b from-[#10B981] to-income text-white shadow-[0_4px_14px_rgba(5,150,105,0.24)] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(5,150,105,0.34)] active:translate-y-[1px] active:border-b-0",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "min-h-[38px] rounded-xl px-3 py-1.5 text-xs gap-1.5",
    md: "min-h-[44px] rounded-2xl px-4 py-2.5 text-sm gap-2",
  };
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex items-center justify-center font-bold outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-primary/35 disabled:pointer-events-none",
        loading ? "btn-loading-3d opacity-95" : "disabled:opacity-50",
        sizes[size],
        styles[variant],
        className,
      )}
    >
      {loading ? (
        <span className="inline-flex items-center gap-1.5" aria-hidden>
          <span className="kf-3d-coin inline-flex size-5 items-center justify-center rounded-md bg-white/20 p-0.5 ring-1 ring-white/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="size-full rounded-[3px] object-contain" />
          </span>
          <SpinnerIcon size={size === "sm" ? 13 : 15} />
        </span>
      ) : leftIcon ? (
        <span className="inline-flex shrink-0">{leftIcon}</span>
      ) : null}
      <span>{children}</span>
      {!loading && rightIcon ? <span className="inline-flex shrink-0">{rightIcon}</span> : null}
    </button>
  );
}

export function Alert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "info" | "success" | "warn" }) {
  const styles = {
    error: "border-expense/25 bg-[#FEF2F2] text-expense",
    info: "border-primary/25 bg-primary-soft text-primary",
    success: "border-income/25 bg-[#ECFDF5] text-income",
    warn: "border-amber-300 bg-[#FFFBEB] text-amber-800",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border px-3.5 py-2.5 text-sm font-medium", styles)}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line bg-surface/60 p-6 text-center text-sm text-muted">{children}</div>;
}

export function Dot({ color }: { color: string | null }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color ?? "#94A3B8" }} />;
}

export const WALLET_TYPE_LABEL: Record<string, string> = {
  bank: "Bank", cash: "Cash", ewallet: "E-wallet", savings: "Tabungan", investment: "Investasi", credit: "Kartu Kredit", other: "Lainnya",
};

export const TX_TYPE_LABEL: Record<string, string> = {
  income: "Pemasukan", expense: "Pengeluaran", transfer_in: "Transfer masuk", transfer_out: "Transfer keluar",
  adjustment: "Penyesuaian", opening: "Saldo awal", refund: "Refund",
};
