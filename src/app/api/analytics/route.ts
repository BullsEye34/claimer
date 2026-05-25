import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [
    claimsByStatus,
    claimsByType,
    fraudScoreRanges,
    payoutByType,
    dailyVolume,
    overrideCount,
  ] = await Promise.all([
    // Claims by status
    prisma.claim.groupBy({ by: ["status"], _count: { id: true } }),

    // Claims by type
    prisma.claim.groupBy({ by: ["type"], _count: { id: true }, _avg: { fraudScore: true } }),

    // Fraud score distribution buckets
    Promise.all([
      prisma.claim.count({ where: { fraudScore: { gte: 0, lt: 30 } } }),
      prisma.claim.count({ where: { fraudScore: { gte: 30, lt: 60 } } }),
      prisma.claim.count({ where: { fraudScore: { gte: 60, lte: 100 } } }),
      prisma.claim.count({ where: { fraudScore: null } }),
    ]),

    // Payout totals by type
    prisma.claim.groupBy({
      by: ["type"],
      where: { status: "APPROVED" },
      _sum: { payoutEstimate: true },
      _count: { id: true },
    }),

    // Daily claim volume — last 14 days
    prisma.$queryRaw<{ date: string; count: bigint }[]>`
      SELECT DATE("createdAt")::text AS date, COUNT(*)::bigint AS count
      FROM "Claim"
      WHERE "createdAt" >= NOW() - INTERVAL '14 days'
      GROUP BY DATE("createdAt")
      ORDER BY DATE("createdAt")
    `,

    // Override count (adjuster-changed decisions)
    prisma.auditLog.count({ where: { action: "OVERRIDE" } }),
  ]);

  const [lowRisk, medRisk, highRisk, unscored] = fraudScoreRanges;

  return NextResponse.json({
    claimsByStatus: claimsByStatus.map((r) => ({ status: r.status, count: r._count.id })),
    claimsByType: claimsByType.map((r) => ({
      type: r.type,
      count: r._count.id,
      avgFraudScore: r._avg.fraudScore ?? null,
    })),
    fraudDistribution: [
      { label: "Low (0–29)", count: lowRisk, color: "#22c55e" },
      { label: "Medium (30–59)", count: medRisk, color: "#eab308" },
      { label: "High (60–100)", count: highRisk, color: "#ef4444" },
      { label: "Unscored", count: unscored, color: "#d1d5db" },
    ],
    payoutByType: payoutByType.map((r) => ({
      type: r.type,
      total: r._sum.payoutEstimate ?? 0,
      approvedCount: r._count.id,
    })),
    dailyVolume: dailyVolume.map((r) => ({ date: r.date, count: Number(r.count) })),
    overrideCount,
  });
}
