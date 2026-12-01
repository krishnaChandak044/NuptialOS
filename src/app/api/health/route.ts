import { NextResponse } from "next/server";
import { db } from "@/db";
import { workspaces } from "@/db/schema";

export async function GET() {
  try {
    await db.select({ id: workspaces.id }).from(workspaces).limit(1);
    return NextResponse.json({
      ok: true,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "DB error" },
      { status: 500 }
    );
  }
}
