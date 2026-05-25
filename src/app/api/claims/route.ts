import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/minio";
import { claimQueue } from "@/lib/queue";
import { ClaimStatus, ClaimType } from "@prisma/client";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const type = searchParams.get("type");

  const validStatus = status && Object.values(ClaimStatus).includes(status as ClaimStatus)
    ? (status as ClaimStatus)
    : undefined;

  const claims = await prisma.claim.findMany({
    where: {
      ...(validStatus ? { status: validStatus } : {}),
      ...(type ? { type: type as ClaimType } : {}),
    },
    include: {
      claimant: true,
      fraudFlags: true,
      documents: { take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(claims);
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "A document file is required." }, { status: 400 });
  }

  // Create a placeholder claimant — the worker will overwrite this with
  // real contact details extracted from the document.
  const placeholderEmail = `pending-${randomUUID()}@placeholder.internal`;
  const claimant = await prisma.claimant.create({
    data: { name: "Extracting…", email: placeholderEmail },
  });

  // Claim type defaults to PROPERTY; the worker will correct it from the PDF.
  const claim = await prisma.claim.create({
    data: { claimantId: claimant.id, type: ClaimType.PROPERTY, status: ClaimStatus.PENDING },
  });

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileUrl = await uploadFile(buffer, file.name, file.type);

  await prisma.claimDocument.create({
    data: { claimId: claim.id, fileName: file.name, fileUrl, fileType: file.type },
  });

  await claimQueue.add("analyze", { claimId: claim.id });

  return NextResponse.json(claim, { status: 201 });
}
