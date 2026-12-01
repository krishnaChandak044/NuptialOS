import { NextResponse } from "next/server";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const snapshot = await getWorkspaceSnapshot(session);
  return NextResponse.json(snapshot);
}
