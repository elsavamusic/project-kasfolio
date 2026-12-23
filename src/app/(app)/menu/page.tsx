import Link from "next/link";
import { VerifiedBadge } from "@/components/icons";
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

type MenuIconId = "target" | "business" | "debt" | "wallet" | "category" | "receipt" | "import" | "trash" | "log";

function MenuIcon({ id }: { id: MenuIconId }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "target":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="6" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case "business":
      return (
        <svg {...props}>
          <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
          <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
          <path d="M2 7h20" />
        </svg>
      );
    case "debt":
      return (
        <svg {...props}>
          <path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17" />
          <path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" />
          <path d="m2 16 6 6" />
          <circle cx="16" cy="9" r="2.9" />
          <circle cx="6" cy="5" r="3" />
        </svg>
      );
    case "wallet":
      return (
        <svg {...props}>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
      );
    case "category":
      return (
        <svg {...props}>
          <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
          <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
        </svg>
      );
    case "receipt":
      return (
        <svg {...props}>
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3" />
        </svg>
      );
    case "import":
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M12 18v-6" />
          <path d="m9 15 3-3 3 3" />
        </svg>
      );
    case "trash":
      return (
        <svg {...props}>
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      );
    case "log":
      return (
        <svg {...props}>
          <path d="M12 8v4l3 3" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      );
  }
}

const GROUPS: Array<{
  title: string;
  items: Array<{ href: string; icon: MenuIconId; badge: string; label: string; desc: string }>;
}> = [
  {
    title: "Keuangan & Usaha",
    items: [
      {
        href: "/target-gaji",
        icon: "target",
        badge: "bg-primary-soft text-primary",
        label: "Target Gaji & Alokasi 50/30/20",
        desc: "Atur target penghasilan bulanan untuk indikator Beranda",
      },
      {
        href: "/usaha",
        icon: "business",
        badge: "bg-[#F5F3FF] text-[#7C3AED]",
        label: "Usaha & Laba Rugi",
        desc: "Buku usaha terpisah, omzet, HPP, modal & prive",
      },
      {
        href: "/hutang",
        icon: "debt",
        badge: "bg-[#FFFBEB] text-[#D97706]",
        label: "Hutang & Piutang",
        desc: "Catat cicilan, sisa tagihan & jatuh tempo",
      },
      {
        href: "/wallet",
        icon: "wallet",
        badge: "bg-primary-soft text-primary",
        label: "Wallet",
        desc: "Kelola rekening bank, cash & e-wallet",
      },
      {
        href: "/kategori",
        icon: "category",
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
        href: "/struk",
        icon: "receipt",
        badge: "bg-[#ECFDF5] text-income",
        label: "Scan Struk & Catat Satuan",
        desc: "Upload screenshot bukti transfer, auto-isi penerima & goals gaji",
      },
      {
        href: "/impor",
        icon: "import",
        badge: "bg-primary-soft text-primary",
        label: "Impor Mutasi (BCA, SeaBank & CSV)",
        desc: "Upload PDF mutasi BCA / SeaBank atau bulk CSV",
      },
      {
        href: "/sampah",
        icon: "trash",
        badge: "bg-[#FEF2F2] text-expense",
        label: "Sampah (30 Hari)",
        desc: "Pulihkan transaksi yang sempat terhapus",
      },
      {
        href: "/log",
        icon: "log",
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
  const displayHandle = user.email.endsWith("@local.kasfolio")
    ? `@${user.email.replace("@local.kasfolio", "")}`
    : user.email;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Menu" />

      {/* Hero Profile Card */}
      <Link href="/pengaturan" className="block group max-md:min-h-[44px]">
        <Card className="flex items-center gap-4 border-primary/20 bg-gradient-to-r from-card to-primary-soft/45 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_8px_24px_rgba(10,104,244,0.1)]">
          <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl border-b-[3px] border-[#074BB3] bg-gradient-to-b from-[#1E82FF] to-primary text-lg font-extrabold text-white shadow-[0_6px_16px_rgba(10,104,244,0.28)] transition-transform duration-200 group-hover:scale-105">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-income" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-base font-extrabold text-[#0F172A]">{user.name}</span>
              <VerifiedBadge size={17} />
            </div>
            <div className="truncate text-xs text-muted">{displayHandle}</div>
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
                  className="group flex items-center gap-3.5 px-4 py-3.5 transition-all duration-150 hover:bg-surface active:scale-[0.99] max-md:min-h-[44px]"
                >
                  <span
                    className={cx(
                      "flex size-11 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_-2px_0_rgba(15,23,42,0.06)] transition-transform duration-200 group-hover:scale-105",
                      i.badge,
                    )}
                  >
                    <MenuIcon id={i.icon} />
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

      <section className="space-y-2.5 pt-1">
        <h2 className="px-1 text-xs font-extrabold uppercase tracking-wider text-muted">Sesi Akun</h2>
        <SignOutButton variant="menu" />
      </section>
    </div>
  );
}
