"use client";

import { use, useEffect, useRef, useState, useCallback } from "react";
import { formatCurrency, fraudScoreBg, statusColor } from "@/lib/utils";
import Link from "next/link";

interface Claim {
  id: string;
  type: string;
  status: string;
  fraudScore: number | null;
  fraudReasoning: string | null;
  payoutEstimate: number | null;
  amountRequested: number | null;
  rawDescription: string | null;
  incidentDate: string | null;
  extractedData: Record<string, unknown> | null;
  createdAt: string;
  claimant: { name: string; email: string; phone: string | null };
  documents: { id: string; fileName: string; fileUrl: string; fileType: string }[];
  fraudFlags: { id: string; reason: string; severity: string }[];
}

const severityColor: Record<string, string> = {
  LOW: "bg-yellow-50 text-yellow-700 border-yellow-200",
  MEDIUM: "bg-orange-50 text-orange-700 border-orange-200",
  HIGH: "bg-red-50 text-red-700 border-red-200",
};

export default function ClaimDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [claim, setClaim] = useState<Claim | null>(null);
  const [loading, setLoading] = useState(true);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const statusRef = useRef<string | null>(null);

  const fetchClaim = useCallback(async () => {
    const res = await fetch(`/api/claims/${id}`);
    if (res.ok) {
      const data: Claim = await res.json();
      setClaim(data);
      statusRef.current = data.status;
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchClaim();
    const interval = setInterval(() => {
      if (statusRef.current === "ANALYZING" || statusRef.current === "PENDING") {
        fetchClaim();
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchClaim]);

  async function reanalyze() {
    setReanalyzing(true);
    await fetch(`/api/claims/${id}/analyze`, { method: "POST" });
    await fetchClaim();
    setReanalyzing(false);
  }

  async function updateStatus(status: string) {
    setUpdatingStatus(true);
    await fetch(`/api/claims/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await fetchClaim();
    setUpdatingStatus(false);
  }

  if (loading) return <div className="text-sm text-gray-400 py-12 text-center">Loading…</div>;
  if (!claim) return <div className="text-sm text-red-500 py-12 text-center">Claim not found.</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-start justify-between">
        <div>
          <Link href="/claims" className="text-sm text-gray-400 hover:text-gray-600">
            ← Claims
          </Link>
          <h1 className="text-xl font-semibold text-gray-900 mt-1">{claim.claimant.name}</h1>
          <p className="text-sm text-gray-400">
            {claim.type} · {new Date(claim.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor(claim.status)}`}>
            {claim.status === "ANALYZING" ? "⏳ Analyzing…" : claim.status}
          </span>
          <button
            onClick={reanalyze}
            disabled={reanalyzing || claim.status === "ANALYZING"}
            className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40"
          >
            {reanalyzing ? "Queuing…" : "Re-analyze"}
          </button>
        </div>
      </div>

      {/* Fraud Assessment — shown whenever analysis ran or claim is in a terminal state */}
      {(claim.fraudScore !== null || claim.fraudFlags.length > 0 || claim.status === "FLAGGED" || claim.status === "REJECTED") && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-gray-900">Fraud Assessment</h2>
            {claim.fraudScore !== null && (
              <span className={`text-sm font-bold px-3 py-1 rounded-full ${fraudScoreBg(claim.fraudScore)}`}>
                Score: {claim.fraudScore.toFixed(0)} / 100
              </span>
            )}
          </div>

          {/* Score bar */}
          {claim.fraudScore !== null && (
            <div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${
                    claim.fraudScore < 30 ? "bg-green-500" : claim.fraudScore < 60 ? "bg-yellow-500" : "bg-red-500"
                  }`}
                  style={{ width: `${claim.fraudScore}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>Low risk</span>
                <span>High risk</span>
              </div>
            </div>
          )}

          {/* AI reasoning — only shown for successful analysis (not error messages) */}
          {claim.fraudReasoning && !claim.fraudReasoning.startsWith("Analysis failed:") && (
            <p className="text-sm text-gray-600 leading-relaxed">{claim.fraudReasoning}</p>
          )}

          {/* Rule-based flags */}
          {claim.fraudFlags.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Rule Flags Triggered</p>
              {claim.fraudFlags.map((flag) => (
                <div
                  key={flag.id}
                  className={`text-xs px-3 py-2.5 rounded-lg border flex items-start gap-2 ${severityColor[flag.severity]}`}
                >
                  <span className="font-semibold shrink-0">{flag.severity}</span>
                  <span>{flag.reason}</span>
                </div>
              ))}
            </div>
          )}

          {/* Analysis failed — job errored, error message stored in fraudReasoning */}
          {claim.fraudScore === null && claim.fraudFlags.length === 0 && (
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-sm text-amber-800 space-y-1">
              <p className="font-medium">Analysis did not complete</p>
              {claim.fraudReasoning?.startsWith("Analysis failed:") ? (
                <p className="text-amber-700 font-mono text-xs break-all">
                  {claim.fraudReasoning}
                </p>
              ) : (
                <p className="text-amber-700">
                  The AI pipeline failed — usually because no LLM provider is configured or the API key is missing.
                  Go to <Link href="/settings" className="underline font-medium">Settings</Link> to configure a provider, then click Re-analyze.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Extracted Data */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h2 className="font-medium text-gray-900">Claim Details</h2>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Claimant</p>
            <p className="text-gray-900 font-medium">{claim.claimant.name}</p>
            <p className="text-gray-500 text-xs">{claim.claimant.email}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Amount Requested</p>
            <p className="text-gray-900 font-medium">
              {claim.amountRequested ? formatCurrency(claim.amountRequested) : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Incident Date</p>
            <p className="text-gray-900">
              {claim.incidentDate ? new Date(claim.incidentDate).toLocaleDateString() : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Payout Estimate</p>
            <p className="text-gray-900 font-medium">
              {claim.payoutEstimate ? formatCurrency(claim.payoutEstimate) : "—"}
            </p>
          </div>
          {claim.rawDescription && (
            <div className="col-span-2">
              <p className="text-xs text-gray-400 uppercase tracking-wide">AI Description</p>
              <p className="text-gray-700">{claim.rawDescription}</p>
            </div>
          )}
        </div>
      </div>

      {/* Documents */}
      {claim.documents.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-medium text-gray-900">Documents</h2>
          {claim.documents.map((doc) => (
            <div key={doc.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">📄 {doc.fileName}</span>
                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline"
                >
                  Open in new tab ↗
                </a>
              </div>
              {doc.fileType === "application/pdf" ? (
                <iframe
                  src={`/api/documents/${doc.id}`}
                  title={doc.fileName}
                  className="w-full rounded-lg border border-gray-200"
                  style={{ height: "700px" }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/documents/${doc.id}`}
                  alt={doc.fileName}
                  className="w-full rounded-lg border border-gray-200 object-contain max-h-[700px]"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Adjuster Actions */}
      {(claim.status === "FLAGGED" || claim.status === "ANALYZING") && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-3">Adjuster Decision</h2>
          <div className="flex gap-3">
            <button
              onClick={() => updateStatus("APPROVED")}
              disabled={updatingStatus}
              className="flex-1 py-2 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-40 transition-colors"
            >
              Approve
            </button>
            <button
              onClick={() => updateStatus("REJECTED")}
              disabled={updatingStatus}
              className="flex-1 py-2 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 transition-colors"
            >
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
