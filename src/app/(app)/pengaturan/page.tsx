import { ChangePasswordForm, ProfileForm } from "@/components/profile-form";
import { VerifiedBadge } from "@/components/icons";
import { ReplayOnboardingButton } from "@/components/onboarding-tour";
import { SignOutButton } from "@/components/sign-out";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Pengaturan" };

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "K";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default async function SettingsPage() {
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const initials = initialsOf(user.name || user.email);
  const displayHandle = user.email.endsWith("@local.kasfolio")
    ? `@${user.email.replace("@local.kasfolio", "")}`
    : user.email;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Profil & Pengaturan" back="/menu" />

      {/* Kartu Identitas Akun Aktif */}
      <Card className="flex items-center gap-4">
        <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1778FF] to-primary text-lg font-extrabold text-white shadow-[0_4px_14px_rgba(10,104,244,0.28)]">
          {initials}
          <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-income" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-lg font-extrabold text-[#0F172A]">{user.name}</span>
            <VerifiedBadge size={18} />
          </div>
          <div className="truncate text-sm text-muted">{displayHandle}</div>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-income">
            ● Akun aktif &amp; terverifikasi
          </span>
        </div>
      </Card>

      <Card>
        <ProfileForm name={user.name} email={user.email} timezone={tz} />
      </Card>

      <Card>
        <ChangePasswordForm />
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="space-y-2.5">
          <div className="font-bold text-text">Cadangkan data</div>
          <p className="text-xs text-muted">
            Unduh seluruh transaksi dalam format CSV (aman untuk Excel &amp; Google Sheets).
          </p>
          <a
            href="/api/export/transaksi"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-text transition hover:border-primary/35 hover:bg-primary-soft hover:text-primary max-md:min-h-[44px]"
          >
            ↓ Unduh backup CSV
          </a>
        </Card>

        <Card className="space-y-2.5">
          <div className="font-bold text-text">Panduan praktek</div>
          <p className="text-xs text-muted">
            Putar ulang tutorial interaktif sambil praktek langsung di setiap menu.
          </p>
          <ReplayOnboardingButton />
        </Card>
      </div>

      <SignOutButton />
    </div>
  );
}
