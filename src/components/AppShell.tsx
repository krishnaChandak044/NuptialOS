"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BedDouble,
  CalendarCheck,
  CalendarClock,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { ROLE_LABELS, WorkspaceRole } from "@/lib/permissions";
import { QuickSearch, SearchableItem } from "./QuickSearch";

interface AppShellProps {
  workspaceName: string;
  workspaceTimezone: string;
  weddingDate: string | null;
  userName: string;
  userRole: WorkspaceRole;
  syncedAt: string;
  attentionCount: number;
  commsDueCount?: number;
  searchItems?: SearchableItem[];
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: CalendarCheck },
  { href: "/guests", label: "Guests", icon: Users },
  { href: "/rooms", label: "Rooms", icon: BedDouble },
  { href: "/plan", label: "Plan", icon: CalendarClock },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/more", label: "More", icon: MoreHorizontal },
];

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function subscribeStandalone(cb: () => void) {
  const mql = window.matchMedia("(display-mode: standalone)");
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

export function AppShell({
  workspaceName,
  workspaceTimezone,
  weddingDate,
  userName,
  userRole,
  syncedAt,
  attentionCount,
  commsDueCount = 0,
  searchItems = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as { standalone?: boolean }).standalone),
    () => false
  );
  const [refreshing, setRefreshing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);

  useEffect(() => {
    const onOnline = () => router.refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        router.refresh();
      }
    };
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, [router]);

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  const handleInstall = async () => {
    const promptEvt = installPrompt as unknown as {
      prompt?: () => Promise<void>;
    };
    if (promptEvt?.prompt) {
      await promptEvt.prompt();
      setInstallPrompt(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const formattedSync = (() => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: workspaceTimezone,
      }).format(new Date(syncedAt));
    } catch {
      return syncedAt.slice(11, 16);
    }
  })();

  const daysToWedding = (() => {
    if (!weddingDate) return null;
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: workspaceTimezone,
    }).format(new Date());
    const diff = Math.round(
      (Date.parse(weddingDate) - Date.parse(todayStr)) / 86_400_000
    );
    if (diff === 0) return "Wedding day";
    if (diff > 0) return `${diff}d to wedding`;
    return `${Math.abs(diff)}d post-wedding`;
  })();

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:border-r md:border-stone-200 md:bg-white md:sticky md:top-0 md:h-dvh">
        <div className="p-5 border-b border-stone-200 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-900 text-amber-100 font-bold text-sm shadow-sm">
              N
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-900">
                NuptialOS
              </p>
              <p className="truncate font-semibold text-stone-900 text-sm">
                {workspaceName}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {daysToWedding ? (
              <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 font-semibold text-rose-900">
                {daysToWedding}
              </span>
            ) : null}
            <span className="rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600">
              {workspaceTimezone}
            </span>
          </div>
        </div>

        <nav aria-label="Primary" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            const badge =
              item.href === "/"
                ? attentionCount
                : item.href === "/messages"
                ? commsDueCount
                : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-rose-900 text-white shadow-sm"
                    : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {badge > 0 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-stone-200 space-y-3 bg-stone-50/70">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-900 text-xs font-bold">
              {userName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div className="text-xs min-w-0">
              <p className="font-semibold text-stone-900 truncate">{userName}</p>
              <p className="text-stone-600 truncate">{ROLE_LABELS[userRole]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Persistent Sync / Context Top Bar */}
        <header className="no-print sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur px-4 py-2.5 sm:px-6">
          <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 md:hidden">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-900 text-amber-100 font-bold text-xs">
                N
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-900">
                  {workspaceName}
                </p>
                <p className="truncate text-[11px] text-stone-600">
                  {daysToWedding ? `${daysToWedding} · ` : ""}
                  {ROLE_LABELS[userRole]}
                </p>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2">
              <QuickSearch items={searchItems} />
            </div>

            <div className="flex items-center gap-2">
              <div className="md:hidden">
                <QuickSearch items={searchItems} />
              </div>

              {installPrompt && !isStandalone ? (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Install</span>
                </button>
              ) : null}

              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  online
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-300 bg-amber-50 text-amber-950"
                }`}
              >
                {online ? (
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {online
                    ? `Synced ${formattedSync}`
                    : `Offline · ${formattedSync}`}
                </span>
                <span className="sm:hidden">{online ? "Live" : "Offline"}</span>
              </span>

              <button
                type="button"
                onClick={handleRefresh}
                aria-label="Refresh workspace data"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {!online ? (
            <div
              role="alert"
              className="mx-auto max-w-6xl mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
            >
              Offline mode — showing cached snapshot from {formattedSync}. Room
              assignments require a connection.
            </div>
          ) : null}
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile primary"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            const badge =
              item.href === "/"
                ? attentionCount
                : item.href === "/messages"
                ? commsDueCount
                : 0;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold min-h-[52px] ${
                    active ? "text-rose-900" : "text-stone-600"
                  }`}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {badge > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 rounded-full bg-amber-500 px-1.5 text-[9px] font-bold text-white">
                        {badge}
                      </span>
                    ) : null}
                  </div>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
