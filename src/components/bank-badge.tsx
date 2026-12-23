import { BANKS, type BankId, type BankSource } from "@/lib/bank-source";
import { cx } from "./ui";

export function BankLogo({ bank, className = "h-5 w-auto" }: { bank: BankId; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={BANKS[bank].logo} alt={`Logo ${BANKS[bank].name}`} width={80} height={26} className={className} />;
}

/** Identitas sumber mutasi: logo, nama bank, dan channel bila diketahui. */
export function BankBadge({ source }: { source: BankSource }) {
  return (
    <span className="inline-flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-1.5">
      <BankLogo bank={source.bank} />
      <span className="text-xs leading-tight">
        <b className="block font-extrabold text-[#0F172A]">{BANKS[source.bank].name}</b>
        {source.channel && <span className="text-muted">{source.channel}</span>}
      </span>
    </span>
  );
}

/** Daftar bank yang filenya sudah bisa dibaca, ditampilkan di dekat tombol upload. */
export function SupportedBanks({ className }: { className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-muted", className)}>
      <span>Sudah didukung:</span>
      {(Object.keys(BANKS) as BankId[]).map((b) => (
        <span key={b} className="inline-flex items-center rounded-lg border border-line bg-white px-2.5 py-1.5">
          <BankLogo bank={b} />
        </span>
      ))}
    </div>
  );
}
