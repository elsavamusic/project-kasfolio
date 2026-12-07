"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "./ui";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="secondary"
      className="w-full"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await authClient.signOut();
        router.replace("/login");
        router.refresh();
      }}
    >
      {loading ? "Keluar..." : "Keluar"}
    </Button>
  );
}
