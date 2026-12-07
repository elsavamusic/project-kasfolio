import { Suspense } from "react";
import { ForgotForm } from "@/components/auth-forms";

export const metadata = { title: "Lupa password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Lupa password</h1>
      <Suspense>
        <ForgotForm />
      </Suspense>
    </>
  );
}
