import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { prisma } from "./prisma";
import { runRuleEngine, buildFraudEdges } from "./fraud-engine";
import { extractClaimData, scoreFraud, estimatePayout, assessPolicyClaim } from "./llm";
import { downloadFile as minioDownload } from "./minio";
import { writeAudit } from "./audit";
import { ClaimStatus, ClaimType, FlagSeverity, MessageRole } from "@prisma/client";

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

      const claimMeta = await prisma.claim.findUnique({
        where: { id: claimId },
        select: { isPolicyClaim: true, status: true },
      });

      const prevStatus = claimMeta?.status;

      await prisma.claim.update({
        where: { id: claimId },
        data: { status: ClaimStatus.ANALYZING, fraudReasoning: null },
      });
      await writeAudit({ claimId, actor: "SYSTEM", action: "STATUS_CHANGE", fromStatus: prevStatus, toStatus: "ANALYZING" });

      // ── Policy-based claim pipeline ──────────────────────────────────────────
      if (claimMeta?.isPolicyClaim) {
        const policyDoc = await prisma.claimDocument.findFirst({ where: { claimId } });
        if (!policyDoc) throw new Error("Policy document not found");

        const { buffer: policyBuffer, mimeType: policyMimeType } = await minioDownload(policyDoc.fileUrl);
        const policyBase64 = policyBuffer.toString("base64");

        // Load conversation history
        const messages = await prisma.claimMessage.findMany({
          where: { claimId },
          orderBy: { createdAt: "asc" },
        });

        const userDescription = messages.find((m) => m.role === MessageRole.USER)?.content ?? "";
        const assistantTurns = messages.filter((m) => m.role === MessageRole.ASSISTANT).length;

        // Extract text from any additional evidence docs the user attached in replies
        const evidenceTexts: string[] = [];
        for (const msg of messages) {
          if (msg.role === MessageRole.USER && msg.fileUrl) {
            try {
              const { buffer } = await minioDownload(msg.fileUrl);
              const { PDFParse } = require("pdf-parse"); // eslint-disable-line @typescript-eslint/no-require-imports
              const parser = new PDFParse({ data: buffer });
              const result = await parser.getText();
              evidenceTexts.push(result.text.trim());
            } catch {
              // Non-PDF evidence — skip text extraction
            }
          }
        }

        const assessment = await assessPolicyClaim(
          policyBase64,
          policyMimeType,
          userDescription,
          assistantTurns,
          evidenceTexts
        );

        if (assessment.type === "QUESTION") {
          // AI needs more info — save its question and wait for the user
          await prisma.claimMessage.create({
            data: { claimId, role: MessageRole.ASSISTANT, content: assessment.question },
          });
          await prisma.claim.update({
            where: { id: claimId },
            data: { status: ClaimStatus.AWAITING_INFO },
          });
          await writeAudit({
            claimId, actor: "AI", action: "AWAITING_EVIDENCE",
            fromStatus: "ANALYZING", toStatus: "AWAITING_INFO",
            note: `AI asked: "${assessment.question}"`,
          });
          return;
        }

        // Full assessment received — update claim fields
        const { claimantId } = (await prisma.claim.findUnique({
          where: { id: claimId },
          select: { claimantId: true },
        }))!;

        const VALID = new Set(Object.values(ClaimType));
        await prisma.claim.update({
          where: { id: claimId },
          data: {
            rawDescription: userDescription,
            amountRequested: assessment.amountRequested ?? null,
            incidentDate: assessment.incidentDate ? new Date(assessment.incidentDate) : null,
            ...(assessment.claimType && VALID.has(assessment.claimType as ClaimType)
              ? { type: assessment.claimType as ClaimType }
              : {}),
          },
        });

        // Update claimant from extracted policy data (same merge logic as standard pipeline)
        const extractedEmail = assessment.claimantEmail?.trim().toLowerCase() ?? null;
        if (extractedEmail) {
          const existing = await prisma.claimant.findUnique({ where: { email: extractedEmail } });
          if (existing && existing.id !== claimantId) {
            await prisma.claim.update({ where: { id: claimId }, data: { claimantId: existing.id } });
            await prisma.claimant.delete({ where: { id: claimantId } });
          } else {
            await prisma.claimant.update({
              where: { id: claimantId },
              data: {
                ...(assessment.claimantName ? { name: assessment.claimantName } : {}),
                email: extractedEmail,
                ...(assessment.claimantPhone ? { phone: assessment.claimantPhone } : {}),
              },
            });
          }
        } else if (assessment.claimantName) {
          await prisma.claimant.update({
            where: { id: claimantId },
            data: { name: assessment.claimantName, ...(assessment.claimantPhone ? { phone: assessment.claimantPhone } : {}) },
          });
        }

        // Run rule engine on the now-updated claim
        const ruleFlags = await runRuleEngine(claimId);
        if (ruleFlags.length > 0) {
          await prisma.fraudFlag.createMany({
            data: ruleFlags.map((f) => ({ claimId, reason: f.reason, severity: f.severity as FlagSeverity })),
          });
        }

        const finalStatus =
          assessment.recommendation === "APPROVE" ? ClaimStatus.APPROVED
          : assessment.recommendation === "REJECT" ? ClaimStatus.REJECTED
          : ClaimStatus.FLAGGED;

        await prisma.claim.update({
          where: { id: claimId },
          data: {
            status: finalStatus,
            fraudScore: assessment.fraudScore,
            fraudReasoning: assessment.reasoning,
            payoutEstimate: assessment.payoutEstimate ?? null,
          },
        });

        // Save the AI assessment as a conversation message for FLAGGED/REJECTED claims.
        // This enables the claimant to reply with additional information, and ensures
        // the turn counter (assistantTurns) is >= 1 so the next analysis goes straight
        // to ASSESSMENT rather than asking another question.
        if (finalStatus === ClaimStatus.FLAGGED || finalStatus === ClaimStatus.REJECTED) {
          const statusLabel = finalStatus === ClaimStatus.FLAGGED ? "⚠️ Flagged for review" : "❌ Rejected";
          await prisma.claimMessage.create({
            data: {
              claimId,
              role: MessageRole.ASSISTANT,
              content: `${statusLabel}\n\n${assessment.reasoning ?? "No further details available."}\n\nIf you have additional information or supporting documents that address this decision, you can submit them below.`,
            },
          });
        }

        await writeAudit({
          claimId, actor: "AI", action: "AI_ASSESSMENT",
          fromStatus: "ANALYZING", toStatus: finalStatus,
          note: `Fraud score: ${assessment.fraudScore}/100. ${assessment.reasoning}`,
        });

        await buildFraudEdges(claimId);
        return;
      }

      // ── Standard claim pipeline ──────────────────────────────────────────────
      const doc = await prisma.claimDocument.findFirst({ where: { claimId } });

      if (doc) {
        const { buffer, mimeType } = await minioDownload(doc.fileUrl);
        const base64 = buffer.toString("base64");

        const extracted = await extractClaimData(base64, mimeType);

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

        const { claimantId } = (await prisma.claim.findUnique({
          where: { id: claimId },
          select: { claimantId: true },
        }))!;

        const extractedEmail = extracted.claimantEmail?.trim().toLowerCase() ?? null;

        if (extractedEmail) {
          const existing = await prisma.claimant.findUnique({ where: { email: extractedEmail } });
          if (existing && existing.id !== claimantId) {
            await prisma.claim.update({ where: { id: claimId }, data: { claimantId: existing.id } });
            await prisma.claimant.delete({ where: { id: claimantId } });
          } else {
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
          await prisma.claimant.update({
            where: { id: claimantId },
            data: {
              name: extracted.claimantName,
              ...(extracted.claimantPhone ? { phone: extracted.claimantPhone } : {}),
            },
          });
        }
        await writeAudit({ claimId, actor: "AI", action: "DATA_EXTRACTED", note: `Claimant: ${extracted.claimantName ?? "unknown"}, Amount: $${extracted.amountRequested ?? 0}` });
      }

      // Rule engine
      const ruleFlags = await runRuleEngine(claimId);
      if (ruleFlags.length > 0) {
        await prisma.fraudFlag.createMany({
          data: ruleFlags.map((f) => ({ claimId, reason: f.reason, severity: f.severity as FlagSeverity })),
        });
      }

      // AI fraud scoring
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

      let payoutResult = null;
      if (fraudResult.score < 70) {
        payoutResult = await estimatePayout(claimSummary);
      }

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
      await writeAudit({
        claimId, actor: "AI", action: "AI_ASSESSMENT",
        fromStatus: "ANALYZING", toStatus: finalStatus,
        note: `Fraud score: ${fraudResult.score}/100. ${fraudResult.reasoning}`,
      });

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
        data: { status: ClaimStatus.FLAGGED, fraudReasoning: `Analysis failed: ${message}` },
      });
      await writeAudit({ claimId: job.data.claimId, actor: "SYSTEM", action: "PIPELINE_ERROR", note: message });
    }
  });

  return worker;
}
