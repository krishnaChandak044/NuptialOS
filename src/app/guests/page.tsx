import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";
import { AuthenticatedShell } from "@/components/AuthenticatedShell";
import { GuestsView } from "@/components/GuestsView";

export const dynamic = "force-dynamic";

export default async function GuestsPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const snapshot = await getWorkspaceSnapshot(session);

  return (
    <AuthenticatedShell snapshot={snapshot}>
      <Suspense fallback={<p className="text-sm text-stone-600">Loading guests…</p>}>
        <GuestsView snapshot={snapshot} />
      </Suspense>
    </AuthenticatedShell>
  );
}
