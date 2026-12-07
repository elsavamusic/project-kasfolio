import Link from "next/link";
import { SignOutButton } from "@/components/sign-out";
import { Card, PageHeader, cx } from "@/components/ui";
import { requireUser } from "@/server/auth";

export const metadata = { title: "Menu" };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const GROUPS = [
  {
    title: "Keuangan & Usaha",
    items: [
      {
        href: "/usaha",
        icon: "🏪",
        badge: "bg-[#F5F3FF] text-[#7C3AED]",
        label: "Usaha & Laba Rugi",
        desc: "Buku usaha terpisah, omzet, HPP, modal & prive",
      },
      {
        href: "/hutang",
        icon: "🤝",
        badge: "bg-[#FFFBEB] text-[#D97706]",
        label: "Hutang & Piutang",
        desc: "Catat cicilan, sisa tagihan & jatuh tempo",
      },
      {
        href: "/wallet",
        icon: "💳",
        badge: "bg-primary-soft text-primary",
        label: "Wallet",
        desc: "Kelola rekening bank, cash & e-wallet",
      },
      {
        href: "/kategori",
        icon: "🏷️",
        badge: "bg-[#ECFDF5] text-income",
        label: "Kategori & Aturan",
        desc: "Kategori custom, subkategori & auto-tagging",
      },
    ],
  },
  {
    title: "Alat & Data",
    items: [
      {
        href: "/impor",
        icon: "🏦",
        badge: "bg-primary-soft text-primary",
        label: "Impor Mutasi (BCA PDF & CSV)",
        desc: "Upload PDF e-Statement BCA langsung atau bulk CSV",
      },
      {
        href: "/sampah",
        icon: "🗑️",
        badge: "bg-[#FEF2F2] text-expense",
        label: "Sampah (30 Hari)",
        desc: "Pulihkan transaksi yang sempat terhapus",
      },
      {
        href: "/log",
        icon: "📋",
        badge: "bg-surface text-text",
        label: "Log Aktivitas",
        desc: "Riwayat permanen setiap perubahan data",
      },
    ],
  },
];

export default async function MenuPage() {
  const { user } = await requireUser();
  const initials = initialsOf(user.name || user.email);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Menu" />

      {/* Hero Profile Card */}
      <Link href="/pengaturan" className="block group">
        <Card className="flex items-center gap-4 border-primary/20 bg-gradient-to-r from-card to-primary-soft/45 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_8px_24px_rgba(10,104,244,0.1)]">
          <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-lg font-extrabold text-white shadow-[0_6px_16px_rgba(10,104,244,0.28)] transition-transform duration-200 group-hover:scale-105">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-income" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-extrabold text-text">{user.name}</div>
            <div className="truncate text-xs text-muted">{user.email}</div>
            <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-primary">
              <span>Kelola Profil, Ganti Password &amp; Backup</span>
              <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
            </div>
          </div>
        </Card>
      </Link>

      {/* Grouped Vibrant Menu Sections */}
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2.5">
          <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">{g.title}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  className="group flex items-center gap-3.5 px-4 py-3.5 transition-all duration-150 hover:bg-surface active:scale-[0.99]"
                >
                  <span
                    className={cx(
                      "flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl shadow-[inset_0_-2px_0_rgba(15,23,42,0.06)] transition-transform duration-200 group-hover:scale-105",
                      i.badge,
                    )}
                  >
                    {i.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-bold text-text">{i.label}</div>
                    <div className="mt-0.5 text-xs text-muted">{i.desc}</div>
                  </div>
                  <span className="text-sm font-bold text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="pt-2">
        <SignOutButton />
      </div>
    </div>
  );
}
