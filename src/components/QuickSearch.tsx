"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BedDouble,
  Building2,
  CalendarClock,
  CheckSquare,
  Search,
  Users,
  X,
} from "lucide-react";

export interface SearchableItem {
  id: string;
  kind: "guest" | "room" | "task" | "vendor" | "schedule";
  title: string;
  subtitle: string;
  href: string;
}

export function QuickSearch({ items }: { items: SearchableItem[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items.slice(0, 8);
    return items
      .filter(
        (i) =>
          i.title.toLowerCase().includes(s) ||
          i.subtitle.toLowerCase().includes(s) ||
          i.kind.includes(s)
      )
      .slice(0, 12);
  }, [items, q]);

  const iconFor = (kind: SearchableItem["kind"]) => {
    switch (kind) {
      case "guest":
        return Users;
      case "room":
        return BedDouble;
      case "task":
        return CheckSquare;
      case "vendor":
        return Building2;
      case "schedule":
        return CalendarClock;
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setQ("");
          setOpen(true);
        }}
        className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 min-h-[38px]"
      >
        <Search className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
        <span className="hidden sm:inline">Quick jump</span>
        <kbd className="hidden lg:inline rounded bg-white border border-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">
          ⌘K
        </kbd>
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Quick search across workspace"
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => setOpen(false)}
      >
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
            <Search className="h-4 w-4 text-stone-500 shrink-0" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Jump to guest, room, task, vendor, or schedule item…"
              aria-label="Search workspace"
              className="w-full border-0 bg-transparent text-sm text-stone-900 focus:outline-none min-h-[40px]"
            />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close quick search"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500">
              No matching records found.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
              {results.map((item) => {
                const Icon = iconFor(item.kind);
                return (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-stone-50"
                    >
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-stone-900">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-stone-500">
                          {item.subtitle}
                        </p>
                      </div>
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-600">
                        {item.kind}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
