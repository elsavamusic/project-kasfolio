import { Suspense } from "react";
import { RegisterForm } from "@/components/auth-forms";

export const metadata = { title: "Daftar" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Daftar</h1>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </>
  );
}
