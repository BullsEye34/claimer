import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/minio";
import { claimQueue } from "@/lib/queue";
import { ClaimStatus, MessageRole } from "@prisma/client";

/**
 * POST /api/claims/[id]/reply
 * Accepts the claimant's reply to an AI question (text + optional file).
 * Re-queues the claim for analysis after saving the message.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const claim = await prisma.claim.findUnique({ where: { id } });
  if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Allow replies when:
  //   - AI asked a question and is waiting for info (AWAITING_INFO)
  //   - Claim is under human review (PENDING_REVIEW) — customer can supply more info
  //   - Claim was flagged or rejected (policy claims) — claimant can appeal with evidence
  const canReply =
    claim.status === ClaimStatus.AWAITING_INFO ||
    claim.status === ClaimStatus.PENDING_REVIEW ||
    ((claim.status === ClaimStatus.FLAGGED || claim.status === ClaimStatus.REJECTED) && claim.isPolicyClaim);

  if (!canReply) {
    return NextResponse.json({ error: "Replies are not accepted for this claim in its current state." }, { status: 400 });
  }

  const formData = await req.formData();
  const message = (formData.get("message") as string | null)?.trim();
  const file = formData.get("file") as File | null;

  if (!message && !file) {
    return NextResponse.json({ error: "Reply must include a message or a file." }, { status: 400 });
  }

  // Upload evidence file if provided
  let fileUrl: string | undefined;
  if (file) {
    const buffer = Buffer.from(await file.arrayBuffer());
    fileUrl = await uploadFile(buffer, file.name, file.type);
    // Also register as a claim document so it appears in the documents section
    await prisma.claimDocument.create({
      data: { claimId: id, fileName: file.name, fileUrl, fileType: file.type },
    });
  }

  // Save the user's reply
  await prisma.claimMessage.create({
    data: {
      claimId: id,
      role: MessageRole.USER,
      content: message ?? (file ? `[Attached: ${file.name}]` : ""),
      fileUrl: fileUrl ?? null,
    },
  });

  // Re-queue for analysis
  await prisma.claim.update({
    where: { id },
    data: { status: ClaimStatus.PENDING },
  });
  await claimQueue.add("analyze", { claimId: id });

  return NextResponse.json({ ok: true });
}
