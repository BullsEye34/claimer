import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/minio";
import { claimQueue } from "@/lib/queue";
import { ClaimStatus, ClaimType, MessageRole } from "@prisma/client";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSession();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const type = searchParams.get("type");

  const validStatus = status && Object.values(ClaimStatus).includes(status as ClaimStatus)
    ? (status as ClaimStatus)
    : undefined;

  // Customers only see claims they submitted
  const ownerFilter = session?.role === "CUSTOMER"
    ? { submittedById: session.id }
    : {};

  const claims = await prisma.claim.findMany({
    where: {
      ...ownerFilter,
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
  const session = await getSession();
  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const isPolicyClaim = formData.get("isPolicyClaim") === "true";
  const userDescription = formData.get("description") as string | null;
  const additionalFiles = formData.getAll("additionalFiles") as File[];

  if (!file) {
    return NextResponse.json({ error: "A document file is required." }, { status: 400 });
  }

  // Description is optional — the AI will ask for details if none is provided.

  // Create a placeholder claimant — the worker will overwrite this with
  // real contact details extracted from the document.
  const placeholderEmail = `pending-${randomUUID()}@placeholder.internal`;
  const claimant = await prisma.claimant.create({
    data: { name: "Extracting…", email: placeholderEmail },
  });

  const claim = await prisma.claim.create({
    data: {
      claimantId: claimant.id,
      type: ClaimType.PROPERTY,
      status: ClaimStatus.PENDING,
      isPolicyClaim,
      // Tag with the logged-in user so customers can see their own claims
      ...(session ? { submittedById: session.id } : {}),
    },
  });

  // Upload and register the primary document
  const buffer = Buffer.from(await file.arrayBuffer());
  const fileUrl = await uploadFile(buffer, file.name, file.type);
  await prisma.claimDocument.create({
    data: { claimId: claim.id, fileName: file.name, fileUrl, fileType: file.type },
  });

  // For policy claims, store the user's description as the first message
  if (isPolicyClaim && userDescription?.trim()) {
    await prisma.claimMessage.create({
      data: { claimId: claim.id, role: MessageRole.USER, content: userDescription.trim() },
    });
  }

  // Upload and store additional supporting documents
  for (const additional of additionalFiles) {
    if (!additional.size) continue; // skip empty entries
    const buf = Buffer.from(await additional.arrayBuffer());
    const url = await uploadFile(buf, additional.name, additional.type);
    await prisma.claimDocument.create({
      data: { claimId: claim.id, fileName: additional.name, fileUrl: url, fileType: additional.type },
    });
    // For policy claims, also attach as a USER message so the worker
    // processes it as claimant-submitted evidence during analysis.
    if (isPolicyClaim) {
      await prisma.claimMessage.create({
        data: {
          claimId: claim.id,
          role: MessageRole.USER,
          content: `Supporting document: ${additional.name}`,
          fileUrl: url,
        },
      });
    }
  }

  await claimQueue.add("analyze", { claimId: claim.id });

  return NextResponse.json(claim, { status: 201 });
}
