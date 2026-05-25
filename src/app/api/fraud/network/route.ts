import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function stablePosition(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(31, h) + id.charCodeAt(i);
    h |= 0;
  }
  return {
    x: Math.abs(h % 700) + 60,
    y: Math.abs((h >>> 12) % 460) + 60,
  };
}

export async function GET() {
  const edges = await prisma.fraudEdge.findMany({
    include: {
      sourceClaim: { include: { claimant: true } },
      targetClaim: { include: { claimant: true } },
    },
  });

  const nodeMap = new Map<string, object>();

  function addNode(claimId: string, claim: {
    status: string;
    fraudScore: number | null;
    type: string;
    claimant: { name: string };
  }) {
    if (!nodeMap.has(claimId)) {
      nodeMap.set(claimId, {
        id: claimId,
        data: {
          label: `${claim.claimant.name}\n${claim.type}`,
          status: claim.status,
          fraudScore: claim.fraudScore,
          claimantName: claim.claimant.name,
          type: claim.type,
        },
        position: stablePosition(claimId),
        type: "claimNode",
      });
    }
  }

  for (const edge of edges) {
    addNode(edge.sourceClaimId, edge.sourceClaim);
    addNode(edge.targetClaimId, edge.targetClaim);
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
