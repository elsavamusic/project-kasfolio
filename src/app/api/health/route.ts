import { NextResponse } from "next/server";
import { checkDbHealth } from "@/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await checkDbHealth();
    return NextResponse.json(
      { ok: true, db: "ok", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[health] Database check failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { ok: false, db: "error", timestamp: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
