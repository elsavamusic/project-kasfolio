import { randomUUID } from "node:crypto";
import { ReceiptScanner } from "@/components/receipt-scanner";
import { PageHeader } from "@/components/ui";
import { toLocalDateString, toLocalTimeString } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { txFormOptions } from "@/server/form-data";
import { getUserTimezone } from "@/server/wallets";

export const metadata = { title: "Scan Struk & Catat Satuan" };

export default async function ReceiptScanPage() {
  const { user, db } = await requireUser();
  const tz = await getUserTimezone(db, user.id);
  const { wallets, categories, showWorkspace } = await txFormOptions(db, user.id);
  const now = new Date();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Scan Struk & Catat Satuan"
        subtitle="Upload screenshot bukti transfer agar nominal, tanggal, dan penerima terisi otomatis."
        back="/menu"
        confirmUnsaved
      />
      <ReceiptScanner
        wallets={wallets}
        categories={categories}
        showWorkspace={showWorkspace}
        defaultDate={toLocalDateString(now, tz)}
        defaultTime={toLocalTimeString(now, tz)}
        idempotencyKey={randomUUID()}
      />
    </div>
  );
}
