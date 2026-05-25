"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/components/UserContext";

type Mode = "document" | "policy";

export default function NewClaimPage() {
  const router = useRouter();
  const authUser = useUser();
  const isCustomer = authUser?.role === "CUSTOMER";

  // Customers are locked to policy mode; staff can switch
  const [mode, setMode] = useState<Mode>(isCustomer ? "policy" : "document");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [additionalFiles, setAdditionalFiles] = useState<File[]>([]);
  const primaryRef = useRef<HTMLInputElement>(null);
  const additionalRef = useRef<HTMLInputElement>(null);

  function handleModeChange(m: Mode) {
    setMode(m);
    setPrimaryFile(null);
    setAdditionalFiles([]);
    setError(null);
  }

  function handleAdditionalFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(e.target.files ?? []);
    setAdditionalFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name));
      return [...prev, ...incoming.filter((f) => !existing.has(f.name))];
    });
    if (additionalRef.current) additionalRef.current.value = "";
  }

  function removeAdditional(index: number) {
    setAdditionalFiles((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!primaryFile) { setError("Please select a file to upload."); return; }

    setLoading(true);
    setError(null);

    const form = new FormData();
    form.set("file", primaryFile);
    form.set("isPolicyClaim", mode === "policy" ? "true" : "false");

    const description = (e.currentTarget.elements.namedItem("description") as HTMLTextAreaElement | null)?.value?.trim();
    if (description) form.set("description", description);

    additionalFiles.forEach((f) => form.append("additionalFiles", f));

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

  const totalFiles = (primaryFile ? 1 : 0) + additionalFiles.length;

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">New Claim</h1>
        <p className="text-sm text-gray-500 mt-1">
          {isCustomer
            ? "Upload your insurance policy and describe what happened."
            : "Choose how you'd like to submit this claim."}
        </p>
      </div>

      {/* Mode toggle — staff only */}
      {!isCustomer && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleModeChange("document")}
            className={`flex flex-col items-start gap-1 p-4 rounded-xl border-2 text-left transition-colors ${
              mode === "document" ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <span className="text-lg">📋</span>
            <span className="text-sm font-semibold text-gray-900">Claim Form</span>
            <span className="text-xs text-gray-500">Upload a completed claim document — AI extracts all details automatically.</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange("policy")}
            className={`flex flex-col items-start gap-1 p-4 rounded-xl border-2 text-left transition-colors ${
              mode === "policy" ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <span className="text-lg">📄</span>
            <span className="text-sm font-semibold text-gray-900">Policy + Description</span>
            <span className="text-xs text-gray-500">Upload a policy and describe the incident — AI may ask for supporting evidence.</span>
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">

        {/* Primary file drop zone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {mode === "document" ? "Claim Document" : "Insurance Policy"}
            <span className="text-red-500 ml-0.5">*</span>
          </label>
          <div
            onClick={() => primaryRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl px-6 py-8 cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
          >
            <div className="text-3xl">{mode === "document" ? "📋" : "📄"}</div>
            {primaryFile ? (
              <div className="text-center">
                <p className="text-sm font-medium text-gray-900">{primaryFile.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">Click to change</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm font-medium text-gray-700">Click to upload</p>
                <p className="text-xs text-gray-400 mt-0.5">PDF or image</p>
              </div>
            )}
            <input
              ref={primaryRef}
              type="file"
              accept="image/*,.pdf"
              className="hidden"
              onChange={(e) => setPrimaryFile(e.target.files?.[0] ?? null)}
            />
          </div>
        </div>

        {/* Description — policy mode only */}
        {mode === "policy" && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Describe your claim
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <textarea
              name="description"
              rows={4}
              placeholder="Describe what happened, when it occurred, and any relevant details about the incident or loss…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
            />
          </div>
        )}

        {/* Supporting documents */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700">
              Supporting Documents
              <span className="text-gray-400 font-normal ml-1">(optional)</span>
            </label>
            <button
              type="button"
              onClick={() => additionalRef.current?.click()}
              className="text-xs px-3 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-600"
            >
              + Add files
            </button>
            <input
              ref={additionalRef}
              type="file"
              accept="image/*,.pdf"
              multiple
              className="hidden"
              onChange={handleAdditionalFiles}
            />
          </div>

          {additionalFiles.length > 0 ? (
            <ul className="space-y-1.5">
              {additionalFiles.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                  <span className="text-base shrink-0">{f.type === "application/pdf" ? "📄" : "🖼️"}</span>
                  <span className="flex-1 text-gray-700 truncate">{f.name}</span>
                  <span className="text-xs text-gray-400 shrink-0">{(f.size / 1024).toFixed(0)} KB</span>
                  <button
                    type="button"
                    onClick={() => removeAdditional(i)}
                    className="text-gray-400 hover:text-red-500 transition-colors text-xs shrink-0 ml-1"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-gray-400 border border-dashed border-gray-200 rounded-lg px-3 py-3 text-center">
              {mode === "policy"
                ? "Attach photos, receipts, reports, or other evidence to speed up processing"
                : "Attach additional documents like photos, repair estimates, or receipts"}
            </p>
          )}
        </div>

        {/* File count badge */}
        {totalFiles > 0 && (
          <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
            <span>📎</span>
            <span>{totalFiles} file{totalFiles !== 1 ? "s" : ""} ready to submit</span>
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
                <li>AI reads your policy to understand what&apos;s covered</li>
                <li>It reviews your description against the policy terms</li>
                <li>Supporting documents you attach are analysed immediately</li>
                <li>Once satisfied, produces a full assessment and decision</li>
              </ul>
            </>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading || !primaryFile}
          className="w-full bg-gray-900 text-white text-sm py-2.5 rounded-lg font-medium hover:bg-gray-700 transition-colors disabled:opacity-40"
        >
          {loading ? "Submitting…" : "Submit Claim"}
        </button>
      </form>
    </div>
  );
}
