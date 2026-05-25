import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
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
  const { status } = body as { status: ClaimStatus };

  const claim = await prisma.claim.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json(claim);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  await prisma.$transaction([
    prisma.fraudEdge.deleteMany({ where: { OR: [{ sourceClaimId: id }, { targetClaimId: id }] } }),
    prisma.fraudFlag.deleteMany({ where: { claimId: id } }),
    prisma.claimDocument.deleteMany({ where: { claimId: id } }),
    // ClaimMessage has onDelete: Cascade, handled automatically
    prisma.claim.delete({ where: { id } }),
  ]);

  return new NextResponse(null, { status: 204 });
}
