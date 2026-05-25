"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  NodeProps,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { fraudScoreBg } from "@/lib/utils";

interface ClaimNodeData {
  label: string;
  status: string;
  fraudScore: number | null;
  claimantName: string;
  type: string;
  [key: string]: unknown;
}

function ClaimNode({ data }: NodeProps) {
  const d = data as ClaimNodeData;
  return (
    <div className="bg-white border border-gray-300 rounded-lg shadow-sm px-3 py-2 min-w-[120px] text-center">
      <Handle type="target" position={Position.Top} className="!bg-gray-400" />
      <p className="text-xs font-medium text-gray-900 truncate">{d.claimantName}</p>
      <p className="text-xs text-gray-400">{d.type}</p>
      {d.fraudScore !== null && (
        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium mt-1 inline-block ${fraudScoreBg(d.fraudScore as number)}`}>
          {(d.fraudScore as number).toFixed(0)}
        </span>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-gray-400" />
    </div>
  );
}

const nodeTypes = { claimNode: ClaimNode };

export function FraudGraph() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGraph = useCallback(async () => {
    const res = await fetch("/api/fraud/network");
    if (res.ok) {
      const data = await res.json();
      setNodes(data.nodes);
      setEdges(data.edges);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-gray-400">
        Loading network…
      </div>
    );
  }

  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-gray-400">
        No fraud connections detected yet. Submit multiple claims from the same claimant to see the network.
      </div>
    );
  }

  return (
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView>
      <Background />
      <Controls />
    </ReactFlow>
  );
}
