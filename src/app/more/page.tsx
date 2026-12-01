import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";
import { AuthenticatedShell } from "@/components/AuthenticatedShell";
import { MoreView } from "@/components/MoreView";

export const dynamic = "force-dynamic";

export default async function MorePage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const snapshot = await getWorkspaceSnapshot(session);

  return (
    <AuthenticatedShell snapshot={snapshot}>
      <MoreView snapshot={snapshot} />
    </AuthenticatedShell>
  );
}
