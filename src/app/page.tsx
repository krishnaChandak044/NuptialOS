import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/auth";
import { getWorkspaceSnapshot } from "@/lib/workspace-data";
import { AuthenticatedShell } from "@/components/AuthenticatedShell";
import { TodayView } from "@/components/TodayView";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const session = await getAuthSession();
  if (!session) redirect("/login");

  const snapshot = await getWorkspaceSnapshot(session);

  return (
    <AuthenticatedShell snapshot={snapshot}>
      <TodayView snapshot={snapshot} />
    </AuthenticatedShell>
  );
}
