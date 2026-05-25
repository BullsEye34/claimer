"use client";

import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid,
} from "recharts";
import type { PieLabelRenderProps } from "recharts";

interface AnalyticsData {
  claimsByStatus: { status: string; count: number }[];
  claimsByType: { type: string; count: number; avgFraudScore: number | null }[];
  fraudDistribution: { label: string; count: number; color: string }[];
  payoutByType: { type: string; total: number; approvedCount: number }[];
  dailyVolume: { date: string; count: number }[];
  overrideCount: number;
}

const STATUS_COLORS: Record<string, string> = {
  APPROVED: "#22c55e",
  FLAGGED: "#eab308",
  REJECTED: "#ef4444",
  ANALYZING: "#3b82f6",
  AWAITING_INFO: "#a855f7",
  PENDING: "#9ca3af",
};

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); });
  }, []);

  if (loading) return <div className="text-sm text-gray-400 py-16 text-center">Loading analytics…</div>;
  if (!data) return <div className="text-sm text-red-500 py-16 text-center">Failed to load analytics.</div>;

  const totalClaims = data.claimsByStatus.reduce((s, r) => s + r.count, 0);
  const approvedCount = data.claimsByStatus.find((r) => r.status === "APPROVED")?.count ?? 0;
  const approvalRate = totalClaims > 0 ? ((approvedCount / totalClaims) * 100).toFixed(1) : "0";
  const totalPayout = data.payoutByType.reduce((s, r) => s + r.total, 0);
  const scoredClaims = data.fraudDistribution.slice(0, 3).reduce((s, r) => s + r.count, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Portfolio overview and fraud intelligence</p>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Claims", value: totalClaims, sub: "all time" },
          { label: "Approval Rate", value: `${approvalRate}%`, sub: `${approvedCount} approved` },
          { label: "Total Payout", value: formatCurrency(totalPayout), sub: "approved claims" },
          { label: "Adjuster Overrides", value: data.overrideCount, sub: "AI decisions changed" },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">{k.label}</p>
            <p className="text-2xl font-semibold text-gray-900 mt-1">{k.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Row 1: Status breakdown + Daily volume */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-4">Claims by Status</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.claimsByStatus} layout="vertical" margin={{ left: 10, right: 20 }}>
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="status" tick={{ fontSize: 11 }} width={90} />
              <Tooltip formatter={(v) => [v, "Claims"]} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {data.claimsByStatus.map((entry) => (
                  <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#9ca3af"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-4">Daily Claim Volume (last 14 days)</h2>
          {data.dailyVolume.length === 0 ? (
            <div className="flex items-center justify-center h-[220px] text-sm text-gray-400">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data.dailyVolume} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip labelFormatter={(d) => `Date: ${d}`} formatter={(v) => [v, "Claims"]} />
                <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Row 2: Fraud distribution + Claims by type */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-1">Fraud Score Distribution</h2>
          <p className="text-xs text-gray-400 mb-4">{scoredClaims} scored claims</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={data.fraudDistribution}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={(props: PieLabelRenderProps) => {
                  const pct = typeof props.percent === "number" ? props.percent : 0;
                  const lbl = props.name ?? "";
                  return pct > 0 ? `${lbl} (${(pct * 100).toFixed(0)}%)` : "";
                }}
                labelLine={false}
                fontSize={11}
              >
                {data.fraudDistribution.map((entry) => (
                  <Cell key={entry.label} fill={entry.color} />
                ))}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => [v, "Claims"]} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-4">Claims by Type</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.claimsByType} margin={{ left: -10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="type" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                formatter={(v, name) => [
                  name === "count" ? v : typeof v === "number" ? v.toFixed(1) : v,
                  name === "count" ? "Claims" : "Avg Fraud Score",
                ]}
              />
              <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="count" />
              <Bar dataKey="avgFraudScore" fill="#f59e0b" radius={[4, 4, 0, 0]} name="avgFraudScore" />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-4 mt-2 justify-center text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-indigo-500 inline-block" /> Claims</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-400 inline-block" /> Avg Fraud Score</span>
          </div>
        </div>
      </div>

      {/* Row 3: Payout by type table */}
      {data.payoutByType.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-4">Approved Payout by Type</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={data.payoutByType} margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="type" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => [typeof v === "number" ? formatCurrency(v) : v, "Payout"]} />
              <Bar dataKey="total" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
