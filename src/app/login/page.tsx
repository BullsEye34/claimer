"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

const DEMO_ACCOUNTS = [
  {
    role: "Customer",
    color: "bg-blue-50 border-blue-200",
    badge: "bg-blue-100 text-blue-700",
    accounts: [
      { username: "james.hartwell",  password: "demo123", label: "James Hartwell"  },
      { username: "sofia.reyes",     password: "demo123", label: "Sofia Reyes"     },
      { username: "amara.okonkwo",   password: "demo123", label: "Amara Okonkwo"   },
    ],
    note: "Submit & track own claims only",
  },
  {
    role: "Agent",
    color: "bg-green-50 border-green-200",
    badge: "bg-green-100 text-green-700",
    accounts: [
      { username: "sarah.chen",  password: "demo123", label: "Sarah Chen"  },
      { username: "mike.torres", password: "demo123", label: "Mike Torres" },
    ],
    note: "View all claims & fraud — no delete / override",
  },
  {
    role: "Manager",
    color: "bg-amber-50 border-amber-200",
    badge: "bg-amber-100 text-amber-800",
    accounts: [
      { username: "lisa.park", password: "demo123", label: "Lisa Park" },
    ],
    note: "Full access + delete + override AI decision",
  },
  {
    role: "Admin",
    color: "bg-red-50 border-red-200",
    badge: "bg-red-100 text-red-700",
    accounts: [
      { username: "admin", password: "admin123", label: "System Admin" },
    ],
    note: "All permissions",
  },
];

export default function LoginPage() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") ?? "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (res.ok) {
      const data = await res.json();
      // Use a hard navigation so the root layout re-runs on the server and picks
      // up the newly set session cookie — soft router.push() would reuse the
      // cached layout that still has user=null from before login.
      const dest = data.role === "CUSTOMER" ? "/claims" : from === "/login" ? "/" : from;
      window.location.href = dest;
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Login failed.");
      setLoading(false);
    }
  }

  function fillAccount(u: string, p: string) {
    setUsername(u);
    setPassword(p);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-start pt-16 px-4">
      <div className="w-full max-w-4xl space-y-8">

        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-gray-900">Claimer</h1>
          <p className="text-sm text-gray-500 mt-1">AI-powered Insurance Claims & Fraud Detection</p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 items-start">

          {/* Login form */}
          <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Sign in</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                  placeholder="e.g. sarah.chen"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !username || !password}
                className="w-full bg-gray-900 text-white text-sm py-2.5 rounded-lg font-medium hover:bg-gray-700 transition-colors disabled:opacity-40"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>

          {/* Demo accounts reference */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Demo accounts — click to fill
            </p>
            {DEMO_ACCOUNTS.map((group) => (
              <div
                key={group.role}
                className={`rounded-xl border p-4 space-y-2 ${group.color}`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${group.badge}`}>
                    {group.role.toUpperCase()}
                  </span>
                  <span className="text-xs text-gray-500">{group.note}</span>
                </div>
                {group.accounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => fillAccount(acc.username, acc.password)}
                    className="w-full flex items-center justify-between bg-white/70 hover:bg-white border border-white/80 rounded-lg px-3 py-2 text-left transition-colors group"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{acc.label}</p>
                      <p className="text-xs text-gray-400 font-mono">{acc.username}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400 font-mono">{acc.password}</p>
                      <p className="text-[10px] text-gray-400 group-hover:text-gray-600 transition-colors">click to fill →</p>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
