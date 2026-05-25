import { prisma } from "./prisma";

export type AuditActor = string; // "AI" | "SYSTEM" | or a human user's name

export async function writeAudit({
  claimId,
  actor,
  action,
  fromStatus,
  toStatus,
  note,
}: {
  claimId: string;
  actor: AuditActor;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  note?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: { claimId, actor, action, fromStatus: fromStatus ?? null, toStatus: toStatus ?? null, note: note ?? null },
    });
  } catch {
    // Non-fatal — audit failures should never break the main flow
  }
}
