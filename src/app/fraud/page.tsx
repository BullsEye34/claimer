import { FraudGraph } from "@/components/FraudGraph";
import { prisma } from "@/lib/prisma";
import { fraudScoreBg, statusColor, formatCurrency } from "@/lib/utils";
import Link from "next/link";

export default async function FraudPage() {
  const flagged = await prisma.claim.findMany({
    where: { status: { in: ["FLAGGED", "ANALYZING"] } },
    include: { claimant: true, fraudFlags: true },
    orderBy: [{ fraudScore: "desc" }, { createdAt: "desc" }],
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Fraud Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Network view of suspicious claim clusters and the high-risk queue.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-medium text-gray-900">Fraud Network</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Edges connect claims sharing claimants, dates, or anomalous patterns
          </p>
        </div>
        <div className="h-[400px]">
          <FraudGraph />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-medium text-gray-900">High-Risk Queue</h2>
          <span className="text-xs text-gray-400">{flagged.length} claims</span>
        </div>
        <div className="divide-y divide-gray-50">
          {flagged.length === 0 && (
            <p className="px-6 py-8 text-sm text-gray-400 text-center">No flagged claims.</p>
          )}
          {flagged.map((claim) => (
            <Link
              key={claim.id}
              href={`/claims/${claim.id}`}
              className="flex items-start justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium text-gray-900">{claim.claimant.name}</p>
                <p className="text-xs text-gray-400">
                  {claim.type} ·{" "}
                  {claim.amountRequested ? formatCurrency(claim.amountRequested) : "amount TBD"}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {claim.fraudFlags.map((flag) => (
                    <span
                      key={flag.id}
                      className="text-xs px-2 py-0.5 bg-red-50 text-red-700 rounded border border-red-200"
                    >
                      {flag.reason}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 ml-4 shrink-0">
                {claim.fraudScore !== null && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${fraudScoreBg(claim.fraudScore)}`}
                  >
                    Risk {claim.fraudScore.toFixed(0)}
                  </span>
                )}
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(claim.status)}`}>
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
