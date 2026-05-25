import { prisma } from "./prisma";
import { FlagSeverity } from "@prisma/client";

export interface RuleFlag {
  reason: string;
  severity: FlagSeverity;
}

export async function runRuleEngine(claimId: string): Promise<RuleFlag[]> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: { claimant: { include: { claims: true } } },
  });

  if (!claim) return [];

  const flags: RuleFlag[] = [];

  // Rule 1: Repeat claimant — 3+ claims in 30 days
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentClaims = claim.claimant.claims.filter(
    (c) => c.createdAt > thirtyDaysAgo && c.id !== claimId
  );
  if (recentClaims.length >= 2) {
    flags.push({
      reason: `Claimant filed ${recentClaims.length + 1} claims in the last 30 days`,
      severity: FlagSeverity.HIGH,
    });
  }

  // Rule 2: Amount outlier — check mean for claim type
  if (claim.amountRequested) {
    const sametype = await prisma.claim.findMany({
      where: { type: claim.type, id: { not: claimId }, amountRequested: { not: null } },
      select: { amountRequested: true },
    });

    if (sametype.length >= 5) {
      const amounts = sametype.map((c) => c.amountRequested!);
      const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
      const stdDev = Math.sqrt(
        amounts.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / amounts.length
      );

      if (claim.amountRequested > mean + 2 * stdDev) {
        flags.push({
          reason: `Requested amount ($${claim.amountRequested.toLocaleString()}) is ${((claim.amountRequested - mean) / stdDev).toFixed(1)}σ above mean for ${claim.type} claims`,
          severity: FlagSeverity.MEDIUM,
        });
      }
    }
  }

  // Rule 3: Duplicate incident date + same type
  if (claim.incidentDate) {
    const dayStart = new Date(claim.incidentDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);

    const sameDay = await prisma.claim.findMany({
      where: {
        claimantId: claim.claimantId,
        type: claim.type,
        incidentDate: { gte: dayStart, lte: dayEnd },
        id: { not: claimId },
      },
    });

    if (sameDay.length > 0) {
      flags.push({
        reason: `Duplicate ${claim.type} claim for the same incident date`,
        severity: FlagSeverity.HIGH,
      });
    }
  }

  // Rule 4: New claimant, high amount (account age < 7 days)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  if (
    claim.claimant.createdAt > sevenDaysAgo &&
    claim.amountRequested &&
    claim.amountRequested > 10000
  ) {
    flags.push({
      reason: `New claimant (registered < 7 days ago) requesting high amount`,
      severity: FlagSeverity.MEDIUM,
    });
  }

  return flags;
}

export async function buildFraudEdges(claimId: string): Promise<void> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: { claimant: true },
  });
  if (!claim) return;

  // Link to other claims from same claimant
  const siblingClaims = await prisma.claim.findMany({
    where: { claimantId: claim.claimantId, id: { not: claimId } },
  });

  for (const sibling of siblingClaims) {
    const exists = await prisma.fraudEdge.findFirst({
      where: {
        OR: [
          { sourceClaimId: claimId, targetClaimId: sibling.id },
          { sourceClaimId: sibling.id, targetClaimId: claimId },
        ],
      },
    });
    if (!exists) {
      await prisma.fraudEdge.create({
        data: {
          sourceClaimId: claimId,
          targetClaimId: sibling.id,
          reason: "Same claimant",
          weight: 1.0,
        },
      });
    }
  }
}
