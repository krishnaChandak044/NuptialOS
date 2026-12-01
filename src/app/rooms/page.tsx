import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";
import { AuthenticatedShell } from "@/components/AuthenticatedShell";
import { RoomsView } from "@/components/RoomsView";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const snapshot = await getWorkspaceSnapshot(session);

  return (
    <AuthenticatedShell snapshot={snapshot}>
      <Suspense fallback={<p className="text-sm text-stone-600">Loading rooms…</p>}>
        <RoomsView snapshot={snapshot} />
      </Suspense>
    </AuthenticatedShell>
  );
}
