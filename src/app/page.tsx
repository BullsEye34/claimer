import { prisma } from "@/lib/prisma";
import { formatCurrency, fraudScoreBg, statusColor } from "@/lib/utils";
import Link from "next/link";

async function getStats() {
  const [total, approved, flagged, rejected, analyzing, pending, avgFraud, totalPayout] =
    await Promise.all([
      prisma.claim.count(),
      prisma.claim.count({ where: { status: "APPROVED" } }),
      prisma.claim.count({ where: { status: "FLAGGED" } }),
      prisma.claim.count({ where: { status: "REJECTED" } }),
      prisma.claim.count({ where: { status: "ANALYZING" } }),
      prisma.claim.count({ where: { status: "PENDING" } }),
      prisma.claim.aggregate({ _avg: { fraudScore: true } }),
      prisma.claim.aggregate({ _sum: { payoutEstimate: true } }),
    ]);

  return { total, approved, flagged, rejected, analyzing, pending, avgFraud, totalPayout };
}

async function getRecentClaims() {
  return prisma.claim.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: { claimant: true },
  });
}

export default async function DashboardPage() {
  const [stats, recent] = await Promise.all([getStats(), getRecentClaims()]);

  const kpis = [
    { label: "Total Claims", value: stats.total, sub: `${stats.pending} pending` },
    { label: "Approved", value: stats.approved, sub: "auto or manual" },
    { label: "Flagged / Analyzing", value: stats.flagged + stats.analyzing, sub: "needs review" },
    { label: "Rejected", value: stats.rejected, sub: "high-risk claims" },
    {
      label: "Avg Fraud Score",
      value: stats.avgFraud._avg.fraudScore?.toFixed(1) ?? "—",
      sub: "0 = clean, 100 = high risk",
    },
    {
      label: "Total Payout Exposure",
      value: formatCurrency(stats.totalPayout._sum.payoutEstimate ?? 0),
      sub: "approved claims",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">AI-powered claims processing & fraud detection</p>
        </div>
        <Link
          href="/claims/new"
          className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
        >
          New Claim
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">{kpi.label}</p>
            <p className="text-2xl font-semibold text-gray-900 mt-1">{kpi.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-medium text-gray-900">Recent Claims</h2>
          <Link href="/claims" className="text-sm text-gray-500 hover:text-gray-900">
            View all
          </Link>
        </div>
        <div className="divide-y divide-gray-50">
          {recent.length === 0 && (
            <p className="px-6 py-8 text-sm text-gray-400 text-center">
              No claims yet.{" "}
              <Link href="/claims/new" className="underline">
                Submit one
              </Link>
            </p>
          )}
          {recent.map((claim) => (
            <Link
              key={claim.id}
              href={`/claims/${claim.id}`}
              className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50 transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{claim.claimant.name}</p>
                <p className="text-xs text-gray-400">
                  {claim.type} · {new Date(claim.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {claim.fraudScore !== null && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${fraudScoreBg(claim.fraudScore)}`}
                  >
                    Risk {claim.fraudScore.toFixed(0)}
                  </span>
                )}
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(claim.status)}`}
                >
                  {claim.status}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
