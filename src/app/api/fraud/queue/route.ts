import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const flagged = await prisma.claim.findMany({
    where: { status: { in: ["FLAGGED", "ANALYZING"] } },
    include: { claimant: true, fraudFlags: true },
    orderBy: [{ fraudScore: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(flagged);
}
