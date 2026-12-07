/**
 * Instance login untuk aplikasi Next.js + helper "wajib login".
 */
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { createAuth, type Auth } from "./auth-config";
import { ensurePersonalWorkspace } from "./workspaces";

declare global {
  var __kasfolioAuth: Promise<Auth> | undefined;
}

export function getAuth(): Promise<Auth> {
  if (!globalThis.__kasfolioAuth) {
    globalThis.__kasfolioAuth = getDb()
      .then((db) => createAuth(db, { plugins: [nextCookies()] }))
      .catch((err) => {
        globalThis.__kasfolioAuth = undefined;
        throw err;
      });
  }
  return globalThis.__kasfolioAuth;
}

export async function getSessionUser() {
  // headers() dulu: menandai halaman sebagai dinamis (tidak di-render saat build).
  const h = await headers();
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: h });
  return session?.user ?? null;
}

/** Dipakai di setiap halaman/aksi yang butuh login. Tanpa login → /login (AC-06). */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const db = await getDb();
  await ensurePersonalWorkspace(db, user.id);
  return { user, db };
}
