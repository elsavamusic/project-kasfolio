import { ProfileForm } from "@/components/profile-form";
import { SignOutButton } from "@/components/sign-out";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  return (
    <div className="mx-auto max-w-md space-y-4">
      <PageHeader title="Pengaturan" back="/menu" />
      <Card><ProfileForm name={user.name} email={user.email} timezone={tz} /></Card>
      <Card className="space-y-2">
        <div className="font-semibold">Cadangkan data</div>
        <p className="text-xs text-muted">
          Unduh seluruh transaksi kamu dalam format CSV (bisa dibuka langsung di Excel atau Google Sheets).
        </p>
        <a
          href="/api/export/transaksi"
          className="inline-block rounded-xl border border-line bg-card px-4 py-2 text-sm font-semibold hover:bg-line/50"
        >
          Unduh backup CSV
        </a>
      </Card>
      <SignOutButton />
    </div>
  );
}
