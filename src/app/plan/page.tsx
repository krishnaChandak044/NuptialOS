import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";
import { AuthenticatedShell } from "@/components/AuthenticatedShell";
import { PlanView } from "@/components/PlanView";

export const dynamic = "force-dynamic";

export default async function PlanPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const snapshot = await getWorkspaceSnapshot(session);

  return (
    <AuthenticatedShell snapshot={snapshot}>
      <Suspense fallback={<p className="text-sm text-stone-600">Loading plan…</p>}>
        <PlanView snapshot={snapshot} />
      </Suspense>
    </AuthenticatedShell>
  );
}
