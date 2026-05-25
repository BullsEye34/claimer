import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "./prisma";
import { runRuleEngine, buildFraudEdges } from "./fraud-engine";
import { extractClaimData, scoreFraud, estimatePayout } from "./llm";
import { downloadFile } from "./minio";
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
        data: { status: ClaimStatus.ANALYZING, fraudReasoning: null },
      });

      // Step 1: Download the document via MinIO SDK (no HTTP/bucket-policy needed)
      const doc = await prisma.claimDocument.findFirst({ where: { claimId } });

      if (doc) {
        const { buffer, mimeType } = await downloadFile(doc.fileUrl);
        const base64 = buffer.toString("base64");

        const extracted = await extractClaimData(base64, mimeType);

        // Update claim fields from extraction
        await prisma.claim.update({
          where: { id: claimId },
          data: {
            extractedData: extracted as object,
            rawDescription: extracted.description ?? null,
            amountRequested: extracted.amountRequested ?? null,
            incidentDate: extracted.incidentDate ? new Date(extracted.incidentDate) : null,
            ...(extracted.claimType && VALID_CLAIM_TYPES.has(extracted.claimType as ClaimType)
              ? { type: extracted.claimType as ClaimType }
              : {}),
          },
        });

        // Update claimant with contact details extracted from the document.
        // If the extracted email matches an existing claimant (e.g. a repeat filer),
        // reassign this claim to them and remove the placeholder row.
        const { claimantId } = (await prisma.claim.findUnique({
          where: { id: claimId },
          select: { claimantId: true },
        }))!;

        const extractedEmail = extracted.claimantEmail?.trim().toLowerCase() ?? null;

        if (extractedEmail) {
          const existing = await prisma.claimant.findUnique({ where: { email: extractedEmail } });

          if (existing && existing.id !== claimantId) {
            // Known claimant — reassign claim and drop the placeholder
            await prisma.claim.update({ where: { id: claimId }, data: { claimantId: existing.id } });
            await prisma.claimant.delete({ where: { id: claimantId } });
          } else {
            // New claimant — fill in the placeholder with real data
            await prisma.claimant.update({
              where: { id: claimantId },
              data: {
                ...(extracted.claimantName ? { name: extracted.claimantName } : {}),
                email: extractedEmail,
                ...(extracted.claimantPhone ? { phone: extracted.claimantPhone } : {}),
              },
            });
          }
        } else if (extracted.claimantName) {
          // No email in doc — at least fix the name
          await prisma.claimant.update({
            where: { id: claimantId },
            data: {
              name: extracted.claimantName,
              ...(extracted.claimantPhone ? { phone: extracted.claimantPhone } : {}),
            },
          });
        }
      }

      // Step 2: Rule engine
      const ruleFlags = await runRuleEngine(claimId);

      if (ruleFlags.length > 0) {
        await prisma.fraudFlag.createMany({
          data: ruleFlags.map((f) => ({
            claimId,
            reason: f.reason,
            severity: f.severity as FlagSeverity,
          })),
        });
      }

      // Step 3: AI fraud scoring
      const claim = await prisma.claim.findUnique({
        where: { id: claimId },
        include: { claimant: true },
      });

      const claimSummary = [
        `Type: ${claim?.type}`,
        `Amount: $${claim?.amountRequested ?? "unknown"}`,
        `Description: ${claim?.rawDescription ?? "no description"}`,
        `Claimant: ${claim?.claimant.name}`,
      ].join(", ");

      const fraudResult = await scoreFraud(claimSummary, ruleFlags.map((f) => f.reason));

      // Step 4: Payout estimate (only if not high risk)
      let payoutResult = null;
      if (fraudResult.score < 70) {
        payoutResult = await estimatePayout(claimSummary);
      }

      // Step 5: Final status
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
    console.error(`[worker] Job ${job?.id} failed:`, err);
    if (job?.data?.claimId) {
      const message = err instanceof Error ? err.message : String(err);
      await prisma.claim.update({
        where: { id: job.data.claimId },
        data: {
          status: ClaimStatus.FLAGGED,
          // Store the error so the UI can show it instead of a generic message
          fraudReasoning: `Analysis failed: ${message}`,
        },
      });
    }
  });

  return worker;
}
