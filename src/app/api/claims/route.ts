import { NextRequest, NextResponse } from "next/server";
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

  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const phone = formData.get("phone") as string | null;
  const claimType = (formData.get("claimType") as ClaimType) ?? "PROPERTY";
  const file = formData.get("file") as File | null;

  // Upsert claimant
  const claimant = await prisma.claimant.upsert({
    where: { email },
    update: { name, phone: phone || undefined },
    create: { name, email, phone: phone || undefined },
  });

  const claim = await prisma.claim.create({
    data: { claimantId: claimant.id, type: claimType, status: "PENDING" },
  });

  // Upload file if provided
  if (file) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileUrl = await uploadFile(buffer, file.name, file.type);

    await prisma.claimDocument.create({
      data: {
        claimId: claim.id,
        fileName: file.name,
        fileUrl,
        fileType: file.type,
      },
    });

    // Enqueue analysis job
    await claimQueue.add("analyze", { claimId: claim.id });
  }

  return NextResponse.json(claim, { status: 201 });
}
