import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const edges = await prisma.fraudEdge.findMany({
    include: {
      sourceClaim: { include: { claimant: true } },
      targetClaim: { include: { claimant: true } },
    },
  });

  const nodeMap = new Map<string, object>();
  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceClaimId)) {
      nodeMap.set(edge.sourceClaimId, {
        id: edge.sourceClaimId,
        data: {
          label: `${edge.sourceClaim.claimant.name}\n${edge.sourceClaim.type}`,
          status: edge.sourceClaim.status,
          fraudScore: edge.sourceClaim.fraudScore,
          claimantName: edge.sourceClaim.claimant.name,
          type: edge.sourceClaim.type,
        },
        position: { x: Math.random() * 600, y: Math.random() * 400 },
        type: "claimNode",
      });
    }
    if (!nodeMap.has(edge.targetClaimId)) {
      nodeMap.set(edge.targetClaimId, {
        id: edge.targetClaimId,
        data: {
          label: `${edge.targetClaim.claimant.name}\n${edge.targetClaim.type}`,
          status: edge.targetClaim.status,
          fraudScore: edge.targetClaim.fraudScore,
          claimantName: edge.targetClaim.claimant.name,
          type: edge.targetClaim.type,
        },
        position: { x: Math.random() * 600, y: Math.random() * 400 },
        type: "claimNode",
      });
    }
  }

  const nodes = Array.from(nodeMap.values());
  const edgeData = edges.map((e) => ({
    id: e.id,
    source: e.sourceClaimId,
    target: e.targetClaimId,
    label: e.reason,
    animated: true,
  }));

  return NextResponse.json({ nodes, edges: edgeData });
}
