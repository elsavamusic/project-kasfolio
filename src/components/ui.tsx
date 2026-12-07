import Link from "next/link";
import { formatRupiah } from "@/lib/money";

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-line bg-card p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]", className)}>{children}</div>;
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      {back && (
        <Link
          href={back}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense px-3.5 py-2 text-xs font-bold text-white shadow-[0_4px_12px_rgba(225,29,72,0.28)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(225,29,72,0.38)] active:translate-y-[1px] active:border-b-0"
          aria-label="Kembali"
        >
          <span aria-hidden>←</span>
          <span>Kembali</span>
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold tracking-tight text-text sm:text-2xl">{title}</h1>
      {action}
    </div>
  );
}

export function Money({ value, sign, className }: { value: number; sign?: boolean; className?: string }) {
  return <span className={cx("num", className)}>{formatRupiah(value, { sign })}</span>;
}

/** Warna nominal: hijau masuk, merah keluar, abu transfer/penyesuaian (Blueprint C.1). */
export function TxAmount({ type, signed }: { type: string; signed: number }) {
  const neutral = type === "transfer_in" || type === "transfer_out" || type === "adjustment" || type === "opening";
  const color = neutral ? "text-muted" : signed >= 0 ? "text-income" : "text-expense";
  return <Money value={signed} sign className={cx("font-bold", color)} />;
}

export const inputClass =
  "w-full appearance-none rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-text outline-none transition placeholder:text-muted/70 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/12";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-text/90">{label}</span>
      {children}
      {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1.5 block text-sm font-medium text-expense">{error}</span>}
    </label>
  );
}

export function Button({
  children, variant = "primary", className, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const styles = {
    primary:
      "border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-white shadow-[0_5px_16px_rgba(10,104,244,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(10,104,244,0.38)] active:translate-y-[2px] active:border-b-0",
    secondary:
      "border border-line border-b-[3px] border-b-[#CBD5E1] bg-gradient-to-b from-white to-surface text-text shadow-[0_2px_6px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-[2px] active:border-b",
    danger:
      "border-b-[3px] border-[#B9123B] bg-gradient-to-b from-[#F43F5E] to-expense text-white shadow-[0_5px_16px_rgba(225,29,72,0.26)] hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(225,29,72,0.36)] active:translate-y-[2px] active:border-b-0",
    ghost: "text-primary hover:bg-primary-soft active:scale-[0.98]",
  }[variant];
  return (
    <button
      {...props}
      className={cx(
        "inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50",
        styles,
        className,
      )}
    >
      {children}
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
