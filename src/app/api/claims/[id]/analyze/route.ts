import { NextRequest, NextResponse } from "next/server";
import { claimQueue } from "@/lib/queue";
import { prisma } from "@/lib/prisma";

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const claim = await prisma.claim.findUnique({ where: { id } });
  if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Clear previous flags before re-analysis
  await prisma.fraudFlag.deleteMany({ where: { claimId: id } });
  await prisma.fraudEdge.deleteMany({
    where: { OR: [{ sourceClaimId: id }, { targetClaimId: id }] },
  });

  await claimQueue.add("analyze", { claimId: id });

  return NextResponse.json({ queued: true });
}
