import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { ClaimStatus } from "@prisma/client";
import { getSession, canOverride, canDelete } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();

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

  // Customers can only view claims they submitted
  if (session?.role === "CUSTOMER" && claim.submittedById !== session.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(claim);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();

  // Any authenticated non-customer can interact
  if (!session || session.role === "CUSTOMER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  // ── Payout authorization (any staff role) ─────────────────────────────────
  if (body.approvePayout) {
    const claim = await prisma.claim.update({
      where: { id },
      data: {
        payoutApproved: true,
        payoutApprovedAt: new Date(),
        payoutApprovedBy: session.name,
      },
    });
    await writeAudit({
      claimId: id,
      actor: session.name,
      action: "PAYOUT_AUTHORIZED",
      note: `Payout authorized by ${session.name}`,
    });
    return NextResponse.json(claim);
  }

  // ── Status change ─────────────────────────────────────────────────────────
  const { status, justification } = body as { status: ClaimStatus; justification?: string };

  // Overrides (with justification) require Manager or Admin
  if (justification && !canOverride(session.role)) {
    return NextResponse.json(
      { error: "Forbidden — Manager or Admin required for overrides." },
      { status: 403 }
    );
  }

  const existing = await prisma.claim.findUnique({ where: { id }, select: { status: true } });
  const fromStatus = existing?.status;

  const claim = await prisma.claim.update({
    where: { id },
    data: { status },
  });

  const isOverride = !!justification;
  await writeAudit({
    claimId: id,
    actor: session.name,
    action: isOverride ? "OVERRIDE" : "STATUS_CHANGE",
    fromStatus,
    toStatus: status,
    note: justification ?? undefined,
  });

  return NextResponse.json(claim);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();

  if (!session || !canDelete(session.role)) {
    return NextResponse.json({ error: "Forbidden — Manager or Admin required." }, { status: 403 });
  }

  await prisma.$transaction([
    prisma.auditLog.deleteMany({ where: { claimId: id } }),
    prisma.fraudEdge.deleteMany({ where: { OR: [{ sourceClaimId: id }, { targetClaimId: id }] } }),
    prisma.fraudFlag.deleteMany({ where: { claimId: id } }),
    prisma.claimDocument.deleteMany({ where: { claimId: id } }),
    prisma.claim.delete({ where: { id } }),
  ]);

  return new NextResponse(null, { status: 204 });
}
