import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { reconcile } from "@/server/reconcile";

export const dynamic = "force-dynamic";

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Endpoint rekonsiliasi harian terjadwal (Vercel Cron).
 * Dilindungi Bearer CRON_SECRET — ditolak (401) jika secret tidak cocok atau belum disetel.
 */
export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const db = await getDb();
  const report = await reconcile(db);
  return NextResponse.json(
    {
      ok: report.ok,
      checkedAt: new Date().toISOString(),
      problemCount: report.problems.length,
      problems: report.problems,
    },
    { status: report.ok ? 200 : 500, headers: { "Cache-Control": "no-store" } },
  );
}
