import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "./prisma";
import { runRuleEngine, buildFraudEdges } from "./fraud-engine";
import { extractClaimData, scoreFraud, estimatePayout } from "./llm";
import { ClaimStatus, ClaimType, FlagSeverity } from "@prisma/client";

const VALID_CLAIM_TYPES = new Set(Object.values(ClaimType));

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

export const claimQueue = new Queue("claim-analysis", { connection });

export function startWorker() {
  const worker = new Worker(
    "claim-analysis",
    async (job) => {
      const { claimId } = job.data as { claimId: string };

      await prisma.claim.update({
        where: { id: claimId },
        data: { status: ClaimStatus.ANALYZING },
      });

      // Step 1: Get the first document for this claim
      const doc = await prisma.claimDocument.findFirst({ where: { claimId } });
      let extracted = null;

      if (doc) {
        const response = await fetch(doc.fileUrl);
        const buffer = Buffer.from(await response.arrayBuffer());
        const base64 = buffer.toString("base64");
        const mimeType = doc.fileType;

        extracted = await extractClaimData(base64, mimeType);

        await prisma.claim.update({
          where: { id: claimId },
          data: {
            extractedData: extracted as object,
            rawDescription: extracted.description,
            amountRequested: extracted.amountRequested ?? null,
            incidentDate: extracted.incidentDate ? new Date(extracted.incidentDate) : null,
            ...(extracted.claimType && VALID_CLAIM_TYPES.has(extracted.claimType as ClaimType)
              ? { type: extracted.claimType as ClaimType }
              : {}),
          },
        });
      }

      // Step 2: Rule engine
      const ruleFlags = await runRuleEngine(claimId);

      await prisma.fraudFlag.createMany({
        data: ruleFlags.map((f) => ({
          claimId,
          reason: f.reason,
          severity: f.severity as FlagSeverity,
        })),
      });

      // Step 3: AI fraud scoring
      const claim = await prisma.claim.findUnique({
        where: { id: claimId },
        include: { claimant: true },
      });
      const claimSummary = `Type: ${claim?.type}, Amount: $${claim?.amountRequested ?? "unknown"}, Description: ${claim?.rawDescription ?? "no description"}, Claimant: ${claim?.claimant.name}`;

      const fraudResult = await scoreFraud(
        claimSummary,
        ruleFlags.map((f) => f.reason)
      );

      // Step 4: Payout estimate (only if not high risk)
      let payoutResult = null;
      if (fraudResult.score < 70) {
        payoutResult = await estimatePayout(claimSummary);
      }

      // Step 5: Determine final status
      const finalStatus =
        fraudResult.recommendation === "APPROVE"
          ? ClaimStatus.APPROVED
          : fraudResult.recommendation === "REJECT"
          ? ClaimStatus.REJECTED
          : ClaimStatus.FLAGGED;

      await prisma.claim.update({
        where: { id: claimId },
        data: {
          status: finalStatus,
          fraudScore: fraudResult.score,
          fraudReasoning: fraudResult.reasoning,
          payoutEstimate: payoutResult?.estimate ?? null,
        },
      });

      // Step 6: Build fraud graph edges
      await buildFraudEdges(claimId);
    },
    { connection }
  );

  worker.on("failed", async (job, err) => {
    if (job) {
      await prisma.claim.update({
        where: { id: job.data.claimId },
        data: { status: ClaimStatus.FLAGGED },
      });
    }
    console.error(`Job ${job?.id} failed:`, err);
  });

  return worker;
}
