import Link from "next/link";
import { formatRupiah } from "@/lib/money";

export function cx(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("rounded-2xl border border-line bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]", className)}>{children}</div>;
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      {back && (
        <Link href={back} className="-ml-1 rounded-lg px-2 py-1 text-xl text-muted hover:bg-line" aria-label="Kembali">
          ←
        </Link>
      )}
      <h1 className="flex-1 text-xl font-bold">{title}</h1>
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
  return <Money value={signed} sign className={cx("font-semibold", color)} />;
}

export const inputClass =
  "w-full rounded-xl border border-line bg-card px-3 py-2.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-sm text-expense">{error}</span>}
    </label>
  );
}

export function Button({
  children, variant = "primary", className, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const styles = {
    primary: "bg-primary text-white hover:opacity-90",
    secondary: "border border-line bg-card hover:bg-line/50",
    danger: "bg-expense text-white hover:opacity-90",
    ghost: "text-primary hover:bg-line/50",
  }[variant];
  return (
    <button
      {...props}
      className={cx("rounded-xl px-4 py-2.5 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", styles, className)}
    >
      {children}
    </button>
  );
}

export function Alert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "info" | "success" | "warn" }) {
  const styles = {
    error: "border-expense/40 bg-expense/10 text-expense",
    info: "border-primary/30 bg-primary/10",
    success: "border-income/40 bg-income/10 text-income",
    warn: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border px-3 py-2 text-sm", styles)}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">{children}</div>;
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
