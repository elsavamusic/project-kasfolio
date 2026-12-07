import { Suspense } from "react";
import { ResetForm } from "@/components/auth-forms";

export const metadata = { title: "Password baru" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Password baru</h1>
      <Suspense>
        <ResetForm />
      </Suspense>
    </>
  );
}
