"use client";

import { use, useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { formatCurrency, fraudScoreBg, statusColor } from "@/lib/utils";
import { useUser } from "@/components/UserContext";
import Link from "next/link";

const TERMINAL_STATUSES = ["APPROVED", "FLAGGED", "REJECTED"];
const REVIEW_STATUSES   = ["PENDING_REVIEW", "FLAGGED", "ANALYZING"];
const OVERRIDE_OPTIONS = ["APPROVED", "FLAGGED", "REJECTED"] as const;
type OverrideStatus = (typeof OVERRIDE_OPTIONS)[number];

function OverrideModal({
  currentStatus,
  onClose,
  onConfirm,
}: {
  currentStatus: string;
  onClose: () => void;
  onConfirm: (newStatus: OverrideStatus, justification: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<OverrideStatus | null>(null);
  const [justification, setJustification] = useState("");
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const justificationOk = justification.trim().length >= 40;
  const canSubmit = selected !== null && selected !== currentStatus && justificationOk && checked && !submitting;

  async function handleSubmit() {
    if (!canSubmit || !selected) return;
    setSubmitting(true);
    await onConfirm(selected, justification.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xl w-full max-w-md mx-4 p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Override AI Decision</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              This action is logged and cannot be undone automatically.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
          >
            ✕
          </button>
        </div>

        {/* Warning banner */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-800 space-y-1">
          <p className="font-semibold">⚠ Adjuster override required</p>
          <p>
            The AI decision is based on document analysis and fraud-rule evaluation.
            Overrides must be backed by direct evidence review. Incorrect overrides
            may expose the company to financial loss or regulatory risk.
          </p>
        </div>

        {/* Status selector */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
            New Status
          </label>
          <div className="grid grid-cols-3 gap-2">
            {OVERRIDE_OPTIONS.filter((s) => s !== currentStatus).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSelected(s as OverrideStatus)}
                className={`py-2 text-xs font-semibold rounded-lg border-2 transition-colors ${
                  selected === (s as OverrideStatus)
                    ? s === "APPROVED"
                      ? "border-green-600 bg-green-50 text-green-700"
                      : s === "FLAGGED"
                      ? "border-yellow-500 bg-yellow-50 text-yellow-700"
                      : "border-red-600 bg-red-50 text-red-700"
                    : "border-gray-200 text-gray-500 hover:border-gray-300"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Justification */}
        <div>
          <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
            Justification
            <span className={`ml-1 font-normal normal-case ${justificationOk ? "text-green-600" : "text-gray-400"}`}>
              ({justification.trim().length}/40 chars minimum)
            </span>
          </label>
          <textarea
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            rows={3}
            placeholder="State the specific evidence or circumstance that justifies overriding the AI decision…"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
          />
        </div>

        {/* Confirmation checkbox */}
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-gray-900 cursor-pointer"
          />
          <span className="text-xs text-gray-600 leading-relaxed group-hover:text-gray-800 transition-colors">
            I confirm I have personally reviewed the claim evidence and this override reflects my
            independent assessment as an authorized adjuster.
          </span>
        </label>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={onClose}
            className="flex-1 py-2 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="flex-1 py-2 text-sm font-medium rounded-lg bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? "Saving…" : "Confirm Override"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ClaimMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  fileUrl: string | null;
  createdAt: string;
}

interface AuditLog {
  id: string;
  actor: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string;
}

interface Claim {
  id: string;
  type: string;
  status: string;
  isPolicyClaim: boolean;
  fraudScore: number | null;
  fraudReasoning: string | null;
  payoutEstimate: number | null;
  payoutApproved: boolean;
  payoutApprovedAt: string | null;
  payoutApprovedBy: string | null;
  amountRequested: number | null;
  rawDescription: string | null;
  incidentDate: string | null;
  extractedData: Record<string, unknown> | null;
  createdAt: string;
  claimant: { name: string; email: string; phone: string | null };
  documents: { id: string; fileName: string; fileUrl: string; fileType: string }[];
  fraudFlags: { id: string; reason: string; severity: string }[];
  messages: ClaimMessage[];
  auditLogs: AuditLog[];
}

const severityColor: Record<string, string> = {
  LOW: "bg-yellow-50 text-yellow-700 border-yellow-200",
  MEDIUM: "bg-orange-50 text-orange-700 border-orange-200",
  HIGH: "bg-red-50 text-red-700 border-red-200",
};

export default function ClaimDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const authUser = useUser();

  // Permission flags derived from role
  const isCustomer  = authUser?.role === "CUSTOMER";
  const canOverrideAI = authUser?.role === "MANAGER" || authUser?.role === "ADMIN";
  const canDeleteClaim = authUser?.role === "MANAGER" || authUser?.role === "ADMIN";

  const [claim, setClaim] = useState<Claim | null>(null);
  const [loading, setLoading] = useState(true);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replying, setReplying] = useState(false);
  const [showOverride, setShowOverride] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [approvingPayout, setApprovingPayout] = useState(false);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotQuestion, setCopilotQuestion] = useState("");
  const [copilotHistory, setCopilotHistory] = useState<{ q: string; a: string }[]>([]);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotHistoryLoaded, setCopilotHistoryLoaded] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const statusRef = useRef<string | null>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);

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

  async function deleteClaim() {
    setDeleting(true);
    await fetch(`/api/claims/${id}`, { method: "DELETE" });
    router.push("/claims");
  }

  async function overrideStatus(newStatus: OverrideStatus, justification: string) {
    await fetch(`/api/claims/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus, justification }),
    });
    await fetchClaim();
    setShowOverride(false);
  }

  async function handleApprovePayout() {
    setApprovingPayout(true);
    await fetch(`/api/claims/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvePayout: true }),
    });
    await fetchClaim();
    setApprovingPayout(false);
  }

  async function askCopilot(e: React.FormEvent) {
    e.preventDefault();
    if (!copilotQuestion.trim() || copilotLoading) return;
    const q = copilotQuestion.trim();
    setCopilotLoading(true);
    setCopilotQuestion("");

    // Add a blank entry immediately — we'll fill it token by token
    setCopilotHistory((h) => [...h, { q, a: "" }]);

    try {
      const res = await fetch(`/api/claims/${id}/copilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setCopilotHistory((h) => {
          const updated = [...h];
          updated[updated.length - 1] = { q, a: data.error ?? "Request failed." };
          return updated;
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setCopilotHistory((h) => {
          const updated = [...h];
          updated[updated.length - 1] = {
            q,
            a: updated[updated.length - 1].a + chunk,
          };
          return updated;
        });
      }
    } finally {
      setCopilotLoading(false);
    }
  }

  async function loadCopilotHistory() {
    if (copilotHistoryLoaded) return;
    const res = await fetch(`/api/claims/${id}/copilot`);
    if (res.ok) {
      const data = await res.json();
      setCopilotHistory(data.history ?? []);
    }
    setCopilotHistoryLoaded(true);
  }

  async function clearCopilotHistory() {
    setClearingHistory(true);
    await fetch(`/api/claims/${id}/copilot`, { method: "DELETE" });
    setCopilotHistory([]);
    setClearingHistory(false);
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim() && !replyFile) return;
    setReplying(true);
    const form = new FormData();
    form.append("message", replyText);
    if (replyFile) form.append("file", replyFile);
    await fetch(`/api/claims/${id}/reply`, { method: "POST", body: form });
    setReplyText("");
    setReplyFile(null);
    if (replyFileRef.current) replyFileRef.current.value = "";
    await fetchClaim();
    setReplying(false);
  }

  if (loading) return <div className="text-sm text-gray-400 py-12 text-center">Loading…</div>;
  if (!claim) return <div className="text-sm text-red-500 py-12 text-center">Claim not found.</div>;

  const statusLabel =
    claim.status === "ANALYZING"      ? "⏳ Analyzing…"
    : claim.status === "AWAITING_INFO"  ? "💬 Awaiting info"
    : claim.status === "PENDING_REVIEW" ? "🔍 Pending review"
    : claim.status === "APPROVED" && !claim.payoutApproved ? "✅ Approved — payout pending"
    : claim.status === "APPROVED" && claim.payoutApproved  ? "✅ Approved — payout authorized"
    : claim.status;

  return (
    <div className="space-y-6 max-w-3xl">
      {showOverride && (
        <OverrideModal
          currentStatus={claim.status}
          onClose={() => setShowOverride(false)}
          onConfirm={overrideStatus}
        />
      )}

      <div className="flex items-start justify-between">
        <div>
          <Link href="/claims" className="text-sm text-gray-400 hover:text-gray-600">
            ← Claims
          </Link>
          <h1 className="text-xl font-semibold text-gray-900 mt-1">{claim.claimant.name}</h1>
          <p className="text-sm text-gray-400">
            {claim.type} · {new Date(claim.createdAt).toLocaleDateString()}
            {claim.isPolicyClaim && <span className="ml-2 text-purple-500 font-medium">· Policy Claim</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex flex-col items-end gap-1">
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor(claim.status)}`}>
              {statusLabel}
            </span>
            {canOverrideAI && TERMINAL_STATUSES.includes(claim.status) && (
              <button
                onClick={() => setShowOverride(true)}
                className="text-[10px] text-gray-400 hover:text-gray-600 underline underline-offset-2 transition-colors"
              >
                override AI decision
              </button>
            )}
          </div>
          {!isCustomer && claim.status !== "AWAITING_INFO" && (
            <button
              onClick={reanalyze}
              disabled={reanalyzing || claim.status === "ANALYZING"}
              className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40"
            >
              {reanalyzing ? "Queuing…" : "Re-analyze"}
            </button>
          )}
        </div>
      </div>

      {/* Policy claim conversation thread */}
      {claim.isPolicyClaim && claim.messages.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="font-medium text-gray-900">Claim Conversation</h2>
          <div className="space-y-3">
            {claim.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === "USER" ? "flex-row" : "flex-row-reverse"}`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    msg.role === "USER" ? "bg-gray-200 text-gray-600" : "bg-purple-100 text-purple-700"
                  }`}
                >
                  {msg.role === "USER" ? "U" : "AI"}
                </div>
                <div
                  className={`flex-1 text-sm rounded-xl px-4 py-3 leading-relaxed ${
                    msg.role === "USER"
                      ? "bg-gray-100 text-gray-800"
                      : "bg-purple-50 border border-purple-100 text-purple-900"
                  }`}
                >
                  {msg.content}
                  {msg.fileUrl && (
                    <p className="text-xs mt-2 text-gray-500">📎 Attachment uploaded</p>
                  )}
                </div>
              </div>
            ))}

            {/* Inline spinner while analyzing */}
            {(claim.status === "ANALYZING" || claim.status === "PENDING") && (
              <div className="flex gap-3 flex-row-reverse">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 bg-purple-100 text-purple-700">
                  AI
                </div>
                <div className="flex-1 text-sm rounded-xl px-4 py-3 bg-purple-50 border border-purple-100 text-purple-400 italic">
                  Thinking…
                </div>
              </div>
            )}
          </div>

          {/* Reply form — shown for AWAITING_INFO, PENDING_REVIEW, and flagged/rejected policy claims */}
          {(claim.status === "AWAITING_INFO" || claim.status === "PENDING_REVIEW" || ((claim.status === "FLAGGED" || claim.status === "REJECTED") && claim.isPolicyClaim)) && (
            <form onSubmit={sendReply} className="space-y-3 pt-2 border-t border-gray-100">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                {claim.status === "AWAITING_INFO" ? "Your reply" : "Provide additional information"}
              </p>
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={3}
                placeholder="Describe your response or provide the requested information…"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 transition-colors">
                  📎 {replyFile ? replyFile.name : "Attach file"}
                  <input
                    ref={replyFileRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <button
                  type="submit"
                  disabled={replying || (!replyText.trim() && !replyFile)}
                  className="ml-auto px-4 py-1.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 disabled:opacity-40 transition-colors"
                >
                  {replying ? "Sending…" : "Send Reply"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Fraud Assessment — full view for staff; simplified status card for customers */}
      {isCustomer ? (
        // Customers: show a simple decision card without internal risk scores
        (claim.status === "APPROVED" || claim.status === "FLAGGED" || claim.status === "REJECTED" || claim.status === "PENDING_REVIEW") && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
            <h2 className="font-medium text-gray-900">Claim Status</h2>
            {claim.status === "PENDING_REVIEW" && (
              <p className="text-sm text-orange-800 bg-orange-50 border border-orange-200 rounded-lg px-4 py-3">
                Your claim is <strong>under review</strong> by our team. We will get back to you shortly. If you have additional information or documents that may help, you can submit them below.
              </p>
            )}
            {claim.status === "APPROVED" && !claim.payoutApproved && (
              <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                Your claim has been <strong>approved</strong>.{" "}
                {claim.payoutEstimate
                  ? <>Estimated payout: <strong>{formatCurrency(claim.payoutEstimate)}</strong>. Our team will authorize the payment shortly.</>
                  : "Our team will authorize the payment shortly."}
              </p>
            )}
            {claim.status === "APPROVED" && claim.payoutApproved && (
              <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                Your claim has been <strong>approved</strong> and a payout of{" "}
                <strong>{claim.payoutEstimate ? formatCurrency(claim.payoutEstimate) : "the authorized amount"}</strong>{" "}
                has been authorized
                {claim.payoutApprovedAt ? ` on ${new Date(claim.payoutApprovedAt).toLocaleDateString()}` : ""}.
              </p>
            )}
            {claim.status === "FLAGGED" && (
              <p className="text-sm text-yellow-800 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3">
                Your claim is <strong>under review</strong>. Our team may reach out for additional information.
              </p>
            )}
            {claim.status === "REJECTED" && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                Your claim has been <strong>rejected</strong>. If you believe this is incorrect, you can provide additional information below.
              </p>
            )}
          </div>
        )
      ) : (
        // Staff: full fraud assessment with score + flags + reasoning
        (claim.fraudScore !== null || claim.fraudFlags.length > 0 || claim.status === "FLAGGED" || claim.status === "REJECTED") && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-medium text-gray-900">Fraud Assessment</h2>
              {claim.fraudScore !== null && (
                <span className={`text-sm font-bold px-3 py-1 rounded-full ${fraudScoreBg(claim.fraudScore)}`}>
                  Score: {claim.fraudScore.toFixed(0)} / 100
                </span>
              )}
            </div>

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

            {claim.fraudReasoning && !claim.fraudReasoning.startsWith("Analysis failed:") && (
              <p className="text-sm text-gray-600 leading-relaxed">{claim.fraudReasoning}</p>
            )}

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

            {claim.fraudScore === null && claim.fraudFlags.length === 0 && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-sm text-amber-800 space-y-1">
                <p className="font-medium">Analysis did not complete</p>
                {claim.fraudReasoning?.startsWith("Analysis failed:") ? (
                  <p className="text-amber-700 font-mono text-xs break-all">{claim.fraudReasoning}</p>
                ) : (
                  <p className="text-amber-700">
                    The AI pipeline failed — usually because no LLM provider is configured or the API key is missing.
                    Go to <Link href="/settings" className="underline font-medium">Settings</Link> to configure a provider, then click Re-analyze.
                  </p>
                )}
              </div>
            )}
          </div>
        )
      )}

      {/* Standalone reply form for non-policy claims when customer can provide more info */}
      {isCustomer && !claim.isPolicyClaim && claim.status === "PENDING_REVIEW" && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-3">Provide Additional Information</h2>
          <form onSubmit={sendReply} className="space-y-3">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={3}
              placeholder="Share any additional details, context, or documents that may help with your claim…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            />
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer border border-gray-300 rounded-lg px-3 py-1.5 hover:bg-gray-50 transition-colors">
                📎 {replyFile ? replyFile.name : "Attach file"}
                <input
                  ref={replyFileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <button
                type="submit"
                disabled={replying || (!replyText.trim() && !replyFile)}
                className="ml-auto px-4 py-1.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 disabled:opacity-40 transition-colors"
              >
                {replying ? "Sending…" : "Submit Information"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Claim Details */}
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
              <p className="text-xs text-gray-400 uppercase tracking-wide">Description</p>
              <p className="text-gray-700">{claim.rawDescription}</p>
            </div>
          )}
        </div>
      </div>

      {/* Documents */}
      {claim.documents.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-2">
          <h2 className="font-medium text-gray-900 mb-3">
            Documents
            <span className="text-xs font-normal text-gray-400 ml-2">{claim.documents.length} file{claim.documents.length !== 1 ? "s" : ""}</span>
          </h2>
          {claim.documents.map((doc) => {
            const isPdf = doc.fileType === "application/pdf";
            const isExpanded = expandedDocId === doc.id;
            return (
              <div key={doc.id} className="border border-gray-200 rounded-xl overflow-hidden">
                {/* Thumbnail row — always visible */}
                <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors">
                  <span className="text-2xl shrink-0">{isPdf ? "📄" : "🖼️"}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{doc.fileName}</p>
                    <p className="text-xs text-gray-400">{isPdf ? "PDF document" : "Image"}</p>
                  </div>
                  <a
                    href={`/api/documents/${doc.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs text-blue-500 hover:underline shrink-0 px-2"
                  >
                    ↗
                  </a>
                  <button
                    onClick={() => setExpandedDocId(isExpanded ? null : doc.id)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-600 transition-colors shrink-0"
                  >
                    {isExpanded ? "Collapse ▲" : "View ▼"}
                  </button>
                </div>

                {/* Expanded viewer */}
                {isExpanded && (
                  isPdf ? (
                    <iframe
                      src={`/api/documents/${doc.id}`}
                      title={doc.fileName}
                      className="w-full border-t border-gray-200"
                      style={{ height: "700px" }}
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/documents/${doc.id}`}
                      alt={doc.fileName}
                      className="w-full border-t border-gray-200 object-contain max-h-[700px]"
                    />
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Adjuster Actions — for staff when a claim needs human decision */}
      {!isCustomer && REVIEW_STATUSES.includes(claim.status) && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-medium text-gray-900 mb-1">Adjuster Decision</h2>
          {claim.status === "PENDING_REVIEW" && (
            <p className="text-xs text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 mb-3">
              🔍 AI flagged this claim as borderline and requires a human decision before proceeding.
            </p>
          )}
          <div className="flex gap-3">
            <button
              onClick={() => updateStatus("APPROVED")}
              disabled={updatingStatus}
              className="flex-1 py-2 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-40 transition-colors"
            >
              Approve
            </button>
            <button
              onClick={() => updateStatus("FLAGGED")}
              disabled={updatingStatus || claim.status === "FLAGGED"}
              className="flex-1 py-2 text-sm font-medium rounded-lg bg-yellow-500 text-white hover:bg-yellow-600 disabled:opacity-40 transition-colors"
            >
              Flag for Investigation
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

      {/* Payout authorization — shown to staff once claim is approved but payout not yet authorized */}
      {!isCustomer && claim.status === "APPROVED" && !claim.payoutApproved && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <div>
            <h2 className="font-medium text-gray-900">Authorize Payout</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              AI-estimated payout:{" "}
              <strong>{claim.payoutEstimate ? formatCurrency(claim.payoutEstimate) : "TBD"}</strong>.
              Authorize the transfer to the claimant to complete the claim.
            </p>
          </div>
          <button
            onClick={handleApprovePayout}
            disabled={approvingPayout}
            className="px-5 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-40 transition-colors"
          >
            {approvingPayout ? "Authorizing…" : "Authorize Payout"}
          </button>
        </div>
      )}

      {/* Payout authorized confirmation banner */}
      {!isCustomer && claim.status === "APPROVED" && claim.payoutApproved && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-4">
          <p className="text-sm font-semibold text-green-800">✅ Payout authorized</p>
          <p className="text-xs text-green-700 mt-0.5">
            {claim.payoutEstimate ? `${formatCurrency(claim.payoutEstimate)} ` : ""}
            authorized by <strong>{claim.payoutApprovedBy}</strong>
            {claim.payoutApprovedAt ? ` on ${new Date(claim.payoutApprovedAt).toLocaleDateString()}` : ""}
          </p>
        </div>
      )}

      {/* AI Co-pilot — staff only */}
      {!isCustomer && <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <button
          onClick={() => {
            const opening = !copilotOpen;
            setCopilotOpen(opening);
            if (opening) loadCopilotHistory();
          }}
          className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-lg">✨</span>
            <div className="text-left">
              <p className="font-medium text-gray-900 text-sm">AI Claims Co-pilot</p>
              <p className="text-xs text-gray-400">Ask anything about this claim — flags, risk, patterns, missing evidence</p>
            </div>
          </div>
          <span className="text-gray-400 text-sm">{copilotOpen ? "▲" : "▼"}</span>
        </button>

        {copilotOpen && (
          <div className="border-t border-gray-100 p-5 space-y-4">
            {/* Suggested questions — only when no history at all */}
            {copilotHistory.length === 0 && !copilotLoading && (
              <div className="flex flex-wrap gap-2">
                {[
                  "Why was this claim flagged?",
                  "Is this pattern consistent with fraud?",
                  "What evidence is still missing?",
                  "How does this compare to similar claims?",
                  "What should the adjuster look for?",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => setCopilotQuestion(q)}
                    className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Conversation history */}
            {copilotHistory.length > 0 && (
              <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                {copilotHistory.map((entry, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex gap-2">
                      <span className="text-xs font-semibold text-gray-500 shrink-0 mt-0.5">You</span>
                      <p className="text-sm text-gray-800 bg-gray-100 rounded-lg px-3 py-2 flex-1">{entry.q}</p>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-xs font-semibold text-purple-600 shrink-0 mt-0.5">AI</span>
                      <p className="text-sm text-gray-800 bg-purple-50 border border-purple-100 rounded-lg px-3 py-2 flex-1 leading-relaxed whitespace-pre-wrap">
                        {entry.a || (copilotLoading && i === copilotHistory.length - 1 ? "" : "—")}
                        {copilotLoading && i === copilotHistory.length - 1 && (
                          <span className="inline-block animate-pulse text-purple-400 ml-0.5">▋</span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Input + clear */}
            <form onSubmit={askCopilot} className="flex gap-2">
              <input
                value={copilotQuestion}
                onChange={(e) => setCopilotQuestion(e.target.value)}
                placeholder="Ask about this claim…"
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                disabled={copilotLoading}
              />
              {copilotHistory.length > 0 && !copilotLoading && (
                <button
                  type="button"
                  onClick={clearCopilotHistory}
                  disabled={clearingHistory}
                  title="Erase conversation history"
                  className="px-3 py-2 text-xs text-gray-400 border border-gray-300 rounded-lg hover:text-red-500 hover:border-red-300 disabled:opacity-40 transition-colors"
                >
                  {clearingHistory ? "…" : "Clear"}
                </button>
              )}
              <button
                type="submit"
                disabled={copilotLoading || !copilotQuestion.trim()}
                className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 disabled:opacity-40 transition-colors"
              >
                Ask
              </button>
            </form>
          </div>
        )}
      </div>}

      {/* Audit Log — hidden from customers */}
      {!isCustomer && claim.auditLogs.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h2 className="font-medium text-gray-900">Audit Trail</h2>
          <div className="relative">
            <div className="absolute left-3 top-0 bottom-0 w-px bg-gray-100" />
            <div className="space-y-4 pl-8">
              {claim.auditLogs.map((log) => (
                <div key={log.id} className="relative">
                  <div className={`absolute -left-5 top-1 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    log.actor === "AI" ? "bg-purple-400"
                    : log.actor === "SYSTEM" ? "bg-gray-300"
                    : "bg-blue-400"
                  }`} />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide ${
                        log.actor === "AI" ? "bg-purple-100 text-purple-700"
                        : log.actor === "SYSTEM" ? "bg-gray-100 text-gray-600"
                        : "bg-blue-100 text-blue-700"
                      }`}>{log.actor}</span>
                      <span className="text-xs font-medium text-gray-700">{log.action.replace(/_/g, " ")}</span>
                      {log.fromStatus && log.toStatus && (
                        <span className="text-xs text-gray-400">{log.fromStatus} → {log.toStatus}</span>
                      )}
                      <span className="text-xs text-gray-400 ml-auto">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {log.note && (
                      <p className="text-xs text-gray-500 mt-1 leading-relaxed line-clamp-2">{log.note}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete claim — Manager / Admin only */}
      {canDeleteClaim && <div className="flex justify-end pb-2">
        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="text-xs text-gray-400 hover:text-red-500 transition-colors"
          >
            Delete this claim
          </button>
        ) : (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            <p className="text-xs text-red-700 font-medium">Permanently delete this claim and all its data?</p>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-xs text-gray-500 hover:text-gray-700 underline"
            >
              Cancel
            </button>
            <button
              onClick={deleteClaim}
              disabled={deleting}
              className="text-xs font-semibold px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-40 transition-colors"
            >
              {deleting ? "Deleting…" : "Yes, delete"}
            </button>
          </div>
        )}
      </div>}
    </div>
  );
}
