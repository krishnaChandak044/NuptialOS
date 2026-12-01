import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import { AppShell } from "./AppShell";
import type { SearchableItem } from "./QuickSearch";

export function AuthenticatedShell({
  snapshot,
  children,
}: {
  snapshot: WorkspaceSnapshot;
  children: React.ReactNode;
}) {
  const searchItems: SearchableItem[] = [
    ...snapshot.guests.map((g) => ({
      id: g.id,
      kind: "guest" as const,
      title: g.displayName,
      subtitle: `${g.groupName || "Individual"} · ${g.arrivalDate || "Dates TBD"}`,
      href: `/guests?focus=${g.id}`,
    })),
    ...snapshot.assignments
      .filter((a) => a.assignmentStatus !== "released")
      .map((a) => ({
        id: a.id,
        kind: "room" as const,
        title: a.label,
        subtitle: `${a.propertyName} · ${a.guestNames.join(", ")}`,
        href: `/rooms?assignment=${a.id}`,
      })),
    ...snapshot.tasks.map((t) => ({
      id: t.id,
      kind: "task" as const,
      title: t.title,
      subtitle: `${t.ownerName || "Unassigned"} · ${t.status.replace("_", " ")}`,
      href: `/plan?tab=tasks`,
    })),
    ...snapshot.vendors.map((v) => ({
      id: v.id,
      kind: "vendor" as const,
      title: v.name,
      subtitle: `${v.category} · ${v.agreementStatus.replace("_", " ")}`,
      href: `/plan?tab=vendors`,
    })),
    ...snapshot.scheduleItems.map((s) => ({
      id: s.id,
      kind: "schedule" as const,
      title: s.title,
      subtitle: `${s.eventName} · ${s.location || "Location TBD"}`,
      href: `/plan?tab=runsheet`,
    })),
  ];

  const commsDueCount = snapshot.communications.filter(
    (c) =>
      c.status === "follow_up_due" ||
      c.status === "ready" ||
      c.status === "delivery_failed"
  ).length;

  return (
    <AppShell
      workspaceName={snapshot.workspace.name}
      workspaceTimezone={snapshot.workspace.timezone}
      weddingDate={snapshot.workspace.weddingDate}
      userName={snapshot.currentUser.name}
      userRole={snapshot.membership.role}
      syncedAt={snapshot.syncedAt}
      attentionCount={snapshot.attention.length}
      commsDueCount={commsDueCount}
      searchItems={searchItems}
    >
      {children}
    </AppShell>
  );
}
