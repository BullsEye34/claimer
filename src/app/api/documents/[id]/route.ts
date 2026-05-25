import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { downloadFile } from "@/lib/minio";

/**
 * Proxy a stored document through the server so the browser never needs to
 * reach the internal MinIO hostname directly.
 * GET /api/documents/[id]
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const doc = await prisma.claimDocument.findUnique({ where: { id } });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { buffer, mimeType } = await downloadFile(doc.fileUrl);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": mimeType,
      // inline = render in browser, not force-download
      "Content-Disposition": `inline; filename="${doc.fileName}"`,
      "Content-Length": String(buffer.length),
      // Cache for 5 min — documents don't change after upload
      "Cache-Control": "private, max-age=300",
    },
  });
}
