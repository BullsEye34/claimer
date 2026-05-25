import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { formatCurrency, fraudScoreBg, statusColor } from "@/lib/utils";
import Link from "next/link";

function claimStatusLabel(status: string, payoutApproved: boolean): string {
  if (status === "APPROVED") return payoutApproved ? "Approved — payout authorized" : "Approved — payout pending";
  if (status === "PENDING_REVIEW") return "Pending review";
  if (status === "AWAITING_INFO")  return "Awaiting info";
  // Capitalise single-word statuses for readability
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default async function ClaimsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  const [{ status, type }, session] = await Promise.all([
    searchParams,
    getSession(),
  ]);

  const isCustomer = session?.role === "CUSTOMER";
  const ownerFilter = isCustomer ? { submittedById: session!.id } : {};

  const claims = await prisma.claim.findMany({
    where: {
      ...ownerFilter,
      ...(status ? { status: status as never } : {}),
      ...(type ? { type: type as never } : {}),
    },
    include: { claimant: true, fraudFlags: true },
    orderBy: { createdAt: "desc" },
  });

  const statusFilters = ["", "PENDING", "ANALYZING", "PENDING_REVIEW", "AWAITING_INFO", "APPROVED", "FLAGGED", "REJECTED"];
  const typeFilters = ["", "AUTO", "HEALTH", "PROPERTY", "LIFE", "TRAVEL"];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {isCustomer ? "My Claims" : "Claims"}
          </h1>
          {isCustomer && (
            <p className="text-sm text-gray-500 mt-0.5">Claims you have submitted</p>
          )}
        </div>
        <Link
          href="/claims/new"
          className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
        >
          New Claim
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {statusFilters.map((s) => (
            <Link
              key={s}
              href={`/claims?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(type ? { type } : {}) })}`}
              className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                (status ?? "") === s
                  ? "bg-gray-900 text-white"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {s || "All Status"}
            </Link>
          ))}
        </div>
        <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {typeFilters.map((t) => (
            <Link
              key={t}
              href={`/claims?${new URLSearchParams({ ...(status ? { status } : {}), ...(t ? { type: t } : {}) })}`}
              className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                (type ?? "") === t
                  ? "bg-gray-900 text-white"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {t || "All Types"}
            </Link>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-50">
        {claims.length === 0 && (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-gray-400">
              {isCustomer
                ? "You haven't submitted any claims yet."
                : "No claims match filters."}
            </p>
            {isCustomer && (
              <Link
                href="/claims/new"
                className="mt-3 inline-block text-sm text-gray-900 underline underline-offset-2"
              >
                Submit your first claim
              </Link>
            )}
          </div>
        )}
        {claims.map((claim) => (
          <Link
            key={claim.id}
            href={`/claims/${claim.id}`}
            className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-medium text-gray-900">{claim.claimant.name}</p>
              <p className="text-xs text-gray-400">
                {claim.type} · {new Date(claim.createdAt).toLocaleDateString()} ·{" "}
                {claim.amountRequested ? formatCurrency(claim.amountRequested) : "amount TBD"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* Hide fraud details from customers */}
              {!isCustomer && claim.fraudFlags.length > 0 && (
                <span className="text-xs text-red-500 font-medium">
                  {claim.fraudFlags.length} flag{claim.fraudFlags.length > 1 ? "s" : ""}
                </span>
              )}
              {!isCustomer && claim.fraudScore !== null && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${fraudScoreBg(claim.fraudScore)}`}
                >
                  Risk {claim.fraudScore.toFixed(0)}
                </span>
              )}
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor(claim.status)}`}
              >
                {claimStatusLabel(claim.status, claim.payoutApproved)}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
