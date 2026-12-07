import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";

export const metadata = { title: "Masuk" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Masuk</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
