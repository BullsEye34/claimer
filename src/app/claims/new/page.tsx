"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";

type Mode = "document" | "policy";

export default function NewClaimPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("document");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) { setError("Please select a document to upload."); return; }

    setLoading(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    form.set("file", file);
    form.set("isPolicyClaim", mode === "policy" ? "true" : "false");

    try {
      const res = await fetch("/api/claims", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to submit claim");
      }
      router.push(`/claims/${(await res.json()).id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">New Claim</h1>
        <p className="text-sm text-gray-500 mt-1">
          Choose how you'd like to submit your claim.
        </p>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => { setMode("document"); setFileName(null); setError(null); }}
          className={`flex flex-col items-start gap-1 p-4 rounded-xl border-2 text-left transition-colors ${
            mode === "document"
              ? "border-gray-900 bg-gray-50"
              : "border-gray-200 hover:border-gray-300"
          }`}
        >
          <span className="text-lg">📋</span>
          <span className="text-sm font-semibold text-gray-900">Claim Form</span>
          <span className="text-xs text-gray-500">Upload a completed claim document — AI extracts all details automatically.</span>
        </button>

        <button
          type="button"
          onClick={() => { setMode("policy"); setFileName(null); setError(null); }}
          className={`flex flex-col items-start gap-1 p-4 rounded-xl border-2 text-left transition-colors ${
            mode === "policy"
              ? "border-gray-900 bg-gray-50"
              : "border-gray-200 hover:border-gray-300"
          }`}
        >
          <span className="text-lg">📄</span>
          <span className="text-sm font-semibold text-gray-900">Policy + Description</span>
          <span className="text-xs text-gray-500">Upload your policy and describe what happened — AI may ask for supporting evidence.</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">

        {/* File upload drop zone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {mode === "document" ? "Claim Document" : "Insurance Policy"}
          </label>
          <div
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl px-6 py-8 cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
          >
            <div className="text-3xl">{mode === "document" ? "📋" : "📄"}</div>
            {fileName ? (
              <div className="text-center">
                <p className="text-sm font-medium text-gray-900">{fileName}</p>
                <p className="text-xs text-gray-400 mt-0.5">Click to change</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm font-medium text-gray-700">Click to upload</p>
                <p className="text-xs text-gray-400 mt-0.5">PDF or image</p>
              </div>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            />
          </div>
        </div>

        {/* Description — only for policy mode */}
        {mode === "policy" && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Describe your claim
            </label>
            <textarea
              name="description"
              required
              rows={4}
              placeholder="Describe what happened, when it occurred, and any relevant details about the incident or loss…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
            />
          </div>
        )}

        {/* Info box */}
        <div className={`border rounded-lg px-4 py-3 text-xs space-y-1 ${
          mode === "policy"
            ? "bg-purple-50 border-purple-100 text-purple-700"
            : "bg-blue-50 border-blue-100 text-blue-700"
        }`}>
          {mode === "document" ? (
            <>
              <p className="font-medium">What happens after upload</p>
              <ul className="space-y-0.5 list-disc list-inside text-blue-600">
                <li>Claimant name, email, and phone extracted from the document</li>
                <li>Claim type, date, and amount parsed automatically</li>
                <li>Fraud rules evaluated and AI risk score assigned</li>
                <li>Claim routed to Approved, Flagged, or Rejected</li>
              </ul>
            </>
          ) : (
            <>
              <p className="font-medium">How the AI-assisted review works</p>
              <ul className="space-y-0.5 list-disc list-inside text-purple-600">
                <li>AI reads your policy to understand what's covered</li>
                <li>It reviews your description against the policy terms</li>
                <li>May ask for one supporting document (photo, receipt, report)</li>
                <li>Once satisfied, produces a full fraud assessment and decision</li>
              </ul>
            </>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading || !fileName}
          className="w-full bg-gray-900 text-white text-sm py-2.5 rounded-lg font-medium hover:bg-gray-700 transition-colors disabled:opacity-40"
        >
          {loading ? "Submitting…" : "Submit Claim"}
        </button>
      </form>
    </div>
  );
}
