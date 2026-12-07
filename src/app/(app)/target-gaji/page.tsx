import { SalaryTargetForm } from "@/components/salary-target-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/server/auth";

export const metadata = { title: "Target Gaji & Alokasi" };

export default async function SalaryTargetPage() {
  const { user } = await requireUser();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Target Gaji & Alokasi"
        subtitle="Atur patokan penghasilan bulanan untuk memantau kesehatan arus kas di Beranda."
        back="/menu"
      />
      <SalaryTargetForm userId={user.id} />
    </div>
  );
}
