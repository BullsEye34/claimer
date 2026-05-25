"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";

export default function NewClaimPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError("Please select a document to upload.");
      return;
    }

    setLoading(true);
    setError(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/claims", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to submit claim");
      }
      const claim = await res.json();
      router.push(`/claims/${claim.id}`);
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
          Upload a claim document and the AI pipeline will extract all details,
          score for fraud, and route it automatically — no manual entry needed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        {/* Drop zone */}
        <div
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-gray-300 rounded-xl px-6 py-12 cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
        >
          <div className="text-4xl">📄</div>
          {fileName ? (
            <div className="text-center">
              <p className="text-sm font-medium text-gray-900">{fileName}</p>
              <p className="text-xs text-gray-400 mt-0.5">Click to change</p>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">Click to upload a document</p>
              <p className="text-xs text-gray-400 mt-0.5">PDF or image — claimant details extracted automatically</p>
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

        <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 text-xs text-blue-700 space-y-1">
          <p className="font-medium">What happens after upload</p>
          <ul className="space-y-0.5 list-disc list-inside text-blue-600">
            <li>Claimant name, email, and phone extracted from the document</li>
            <li>Claim type, date, and amount parsed automatically</li>
            <li>Fraud rules evaluated and AI risk score assigned</li>
            <li>Claim routed to Approved, Flagged, or Rejected</li>
          </ul>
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
