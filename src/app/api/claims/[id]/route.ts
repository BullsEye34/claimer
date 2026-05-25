import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { ClaimStatus } from "@prisma/client";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const claim = await prisma.claim.findUnique({
    where: { id },
    include: {
      claimant: true,
      documents: true,
      fraudFlags: true,
      messages: { orderBy: { createdAt: "asc" } },
      auditLogs: { orderBy: { createdAt: "asc" } },
      sourceEdges: { include: { targetClaim: { include: { claimant: true } } } },
      targetEdges: { include: { sourceClaim: { include: { claimant: true } } } },
    },
  });

  if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(claim);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { status, justification } = body as { status: ClaimStatus; justification?: string };

  const existing = await prisma.claim.findUnique({ where: { id }, select: { status: true } });
  const fromStatus = existing?.status;

  const claim = await prisma.claim.update({
    where: { id },
    data: { status },
  });

  const isOverride = !!justification;
  await writeAudit({
    claimId: id,
    actor: "ADJUSTER",
    action: isOverride ? "OVERRIDE" : "STATUS_CHANGE",
    fromStatus,
    toStatus: status,
    note: justification ?? undefined,
  });

  return NextResponse.json(claim);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  await prisma.$transaction([
    prisma.auditLog.deleteMany({ where: { claimId: id } }),
    prisma.fraudEdge.deleteMany({ where: { OR: [{ sourceClaimId: id }, { targetClaimId: id }] } }),
    prisma.fraudFlag.deleteMany({ where: { claimId: id } }),
    prisma.claimDocument.deleteMany({ where: { claimId: id } }),
    prisma.claim.delete({ where: { id } }),
  ]);

  return new NextResponse(null, { status: 204 });
}
