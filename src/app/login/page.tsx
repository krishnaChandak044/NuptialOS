"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    email: "lead@nuptialos.app",
    name: "Ananya Sharma",
    role: "Planning lead",
    note: "Full access, member management, sensitive notes, rates & exports",
  },
  {
    email: "rooms@nuptialos.app",
    name: "Vikram Patel",
    role: "Accommodation coordinator",
    note: "Room blocks, assignments, confirmations, sensitive notes & rates",
  },
  {
    email: "family@nuptialos.app",
    name: "Priya Kapoor",
    role: "Family coordinator",
    note: "Guests, RSVPs, events & tasks (no sensitive notes or room rates)",
  },
  {
    email: "dayof@nuptialos.app",
    name: "Kabir Mehta",
    role: "Day-of coordinator",
    note: "Arrivals, check-in, schedule & tasks (no sensitive notes or rates)",
  },
  {
    email: "viewer@nuptialos.app",
    name: "Raj Malhotra",
    role: "Viewer (read-only)",
    note: "Schedules & general counts only (no contacts, notes, rates, or exports)",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("lead@nuptialos.app");
  const [password, setPassword] = useState("nuptialos-demo");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doLogin = async (targetEmail: string, targetPassword: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setSubmitting(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Check your connection and retry.");
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void doLogin(email, password);
  };

  return (
    <main
      id="main-content"
      className="min-h-dvh flex flex-col items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-900 text-amber-100 font-bold text-xl shadow-sm">
            N
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            NuptialOS
          </h1>
          <p className="text-sm text-stone-600">
            Private wedding operations workspace · Invitation-only access
          </p>
        </div>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
              <Lock className="h-3.5 w-3.5 text-rose-900" aria-hidden="true" />
              <span>Sign in to your team account</span>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
              >
                {error}
              </div>
            ) : null}

            <div className="flex flex-col gap-1">
              <label
                htmlFor="login-email"
                className="text-sm font-medium text-stone-800"
              >
                Email address <span aria-hidden="true">*</span>
              </label>
              <span id="login-email-hint" className="text-xs text-stone-500">
                Use the invited email for your coordinator role.
              </span>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="login-email-hint"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="text-sm font-medium text-stone-800"
                >
                  Password <span aria-hidden="true">*</span>
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100"
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-rose-900 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>

        <section
          aria-labelledby="demo-roles-heading"
          className="rounded-2xl border border-stone-200 bg-white/80 p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-rose-900 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="demo-roles-heading"
              className="text-sm font-semibold text-stone-900"
            >
              Demo role switcher (Meera &amp; Rohan Wedding)
            </h2>
          </div>
          <p className="text-xs text-stone-600">
            Test server-enforced least privilege by signing in with any role
            below (demo password: <code>nuptialos-demo</code>).
          </p>
          <ul className="space-y-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <li key={acct.email}>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword("nuptialos-demo");
                    void doLogin(acct.email, "nuptialos-demo");
                  }}
                  className="w-full text-left rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 hover:border-rose-300 hover:bg-rose-50/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-stone-900">
                      {acct.name}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                      {acct.role}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-600">{acct.note}</p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
