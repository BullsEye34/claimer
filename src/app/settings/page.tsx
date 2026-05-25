"use client";

import { useEffect, useState } from "react";

const LOCAL_PORTS: Record<string, string> = {
  OLLAMA: "11434",
  LM_STUDIO: "1234",
  MLX: "8080",
  CUSTOM: "8080",
};

const PROVIDERS = [
  {
    value: "CLAUDE",
    label: "Claude (Anthropic)",
    hint: "Cloud API. Requires an Anthropic API key.",
    baseUrl: null,
    defaultModel: "claude-sonnet-4-6",
    needsKey: true,
    isLocal: false,
  },
  {
    value: "GEMINI",
    label: "Gemini (Google)",
    hint: "Cloud API. Requires a Google AI API key from aistudio.google.com.",
    baseUrl: null,
    defaultModel: "gemini-2.0-flash",
    needsKey: true,
    isLocal: false,
  },
  {
    value: "OLLAMA",
    label: "Ollama",
    hint: "Run locally: ollama serve. Pull a vision model: ollama pull llama3.2-vision",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "llama3.2-vision",
    needsKey: false,
    isLocal: true,
  },
  {
    value: "LM_STUDIO",
    label: "LM Studio",
    hint: "Run locally: open LM Studio → Local Server tab → Start Server.",
    baseUrl: "http://localhost:1234/v1",
    defaultModel: "local-model",
    needsKey: false,
    isLocal: true,
  },
  {
    value: "MLX",
    label: "MLX (Apple Silicon)",
    hint: "Apple Silicon only. Run: pip install mlx-lm && mlx_lm.server --model mlx-community/Qwen2-VL-7B-Instruct-4bit",
    baseUrl: "http://localhost:8080/v1",
    defaultModel: "mlx-community/Qwen2-VL-7B-Instruct-4bit",
    needsKey: false,
    isLocal: true,
  },
  {
    value: "CUSTOM",
    label: "Custom (OpenAI-compatible)",
    hint: "Any server that speaks the OpenAI chat completions API.",
    baseUrl: "http://localhost:8080/v1",
    defaultModel: "model-name",
    needsKey: false,
    isLocal: true,
  },
];

interface TestResult {
  ok: boolean;
  message: string;
  models?: string[];
}

export default function SettingsPage() {
  const [provider, setProvider] = useState("CLAUDE");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("claude-sonnet-4-6");
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [isDocker, setIsDocker] = useState(false);

  const current = PROVIDERS.find((p) => p.value === provider)!;

  // Detect Docker environment
  useEffect(() => {
    fetch("/api/env")
      .then((r) => r.json())
      .then((d) => setIsDocker(d.isDocker ?? false));
  }, []);

  // Load saved config
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        setProvider(data.provider ?? "CLAUDE");
        setBaseUrl(data.baseUrl ?? "");
        setModel(data.model ?? "claude-sonnet-4-6");
        setApiKey(data.apiKey ?? "");
      });
  }, []);

  function resolvedBaseUrl(rawUrl: string) {
    if (!isDocker || !rawUrl) return rawUrl;
    return rawUrl.replace("localhost", "host.docker.internal");
  }

  function handleProviderChange(p: string) {
    setProvider(p);
    setTestResult(null);
    const meta = PROVIDERS.find((x) => x.value === p)!;
    const url = meta.baseUrl ?? "";
    setBaseUrl(resolvedBaseUrl(url));
    setModel(meta.defaultModel);
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    const res = await fetch("/api/settings/test-connection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, baseUrl, model, apiKey }),
    });
    setTestResult(await res.json());
    setTesting(false);
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, baseUrl, model, apiKey }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const port = LOCAL_PORTS[provider];
  const dockerUrl = port ? `http://host.docker.internal:${port}/v1` : null;

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">LLM Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Choose the AI provider powering claim extraction, fraud scoring, and payout estimation.
        </p>
      </div>

      {/* Docker environment banner */}
      {isDocker && (
        <div className="flex items-start gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800">
          <span className="text-base leading-none mt-0.5">🐳</span>
          <p>
            Running inside Docker. For local providers, the Base URL is automatically set to{" "}
            <code className="font-mono text-xs bg-blue-100 px-1 py-0.5 rounded">host.docker.internal</code>{" "}
            so the container can reach services on your Mac.
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
        {/* Provider selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Provider</label>
          <div className="space-y-2">
            {PROVIDERS.map((p) => (
              <label
                key={p.value}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  provider === p.value
                    ? "border-gray-900 bg-gray-50"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="provider"
                  value={p.value}
                  checked={provider === p.value}
                  onChange={() => handleProviderChange(p.value)}
                  className="mt-0.5"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">{p.label}</span>
                    {p.isLocal && (
                      <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-medium">
                        On-device
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{p.hint}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Base URL (not for Claude or Gemini — both are cloud APIs) */}
        {current.value !== "CLAUDE" && current.value !== "GEMINI" && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">Base URL</label>
              {isDocker && dockerUrl && baseUrl !== dockerUrl && (
                <button
                  onClick={() => setBaseUrl(dockerUrl)}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Use Docker URL
                </button>
              )}
            </div>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 font-mono"
              placeholder={resolvedBaseUrl(current.baseUrl ?? "")}
            />
            {isDocker && baseUrl.includes("localhost") && (
              <p className="text-xs text-amber-600 mt-1">
                Using <code className="font-mono">localhost</code> won&apos;t reach your Mac from inside Docker.
                Click &quot;Use Docker URL&quot; above to fix it.
              </p>
            )}
          </div>
        )}

        {/* Model name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 font-mono"
            placeholder={current.defaultModel}
          />
          {current.value === "CLAUDE" && (
            <p className="text-xs text-gray-400 mt-1">
              Available: claude-opus-4-7, claude-sonnet-4-6, claude-haiku-4-5-20251001
            </p>
          )}
          {current.value === "GEMINI" && (
            <p className="text-xs text-gray-400 mt-1">
              Recommended: gemini-2.0-flash (fast, multimodal) · gemini-2.5-pro (most capable) · gemini-1.5-flash
            </p>
          )}
        </div>

        {/* API key */}
        {(current.value === "CLAUDE" || current.value === "GEMINI" || current.value === "CUSTOM") && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              API Key
              {current.value === "CUSTOM" && (
                <span className="text-gray-400 font-normal ml-1">(optional)</span>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 font-mono"
              placeholder={
                apiKey === "***set***"
                  ? "Key saved — enter new key to change"
                  : current.value === "GEMINI"
                  ? "AIza…"
                  : "sk-ant-…"
              }
            />
            {current.value === "GEMINI" && (
              <p className="text-xs text-gray-400 mt-1">
                Get a free key at{" "}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">
                  aistudio.google.com/apikey
                </a>
              </p>
            )}
          </div>
        )}

        {/* Test connection result */}
        {testResult && (
          <div
            className={`text-sm px-4 py-3 rounded-lg border ${
              testResult.ok
                ? "bg-green-50 border-green-200 text-green-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            <p className="font-medium">{testResult.ok ? "Connected" : "Failed"}</p>
            <p className="text-xs mt-0.5">{testResult.message}</p>
            {testResult.models && testResult.models.length > 0 && (
              <p className="text-xs mt-1 text-gray-500">
                Models: {testResult.models.join(", ")}
              </p>
            )}
          </div>
        )}

        <div className="flex gap-3 pt-1">
          <button
            onClick={testConnection}
            disabled={testing}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 transition-colors"
          >
            {testing ? "Testing…" : "Test Connection"}
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex-1 bg-gray-900 text-white text-sm py-2 rounded-lg font-medium hover:bg-gray-700 disabled:opacity-40 transition-colors"
          >
            {saving ? "Saving…" : saved ? "Saved!" : "Save Settings"}
          </button>
        </div>
      </div>

      {/* Local setup instructions */}
      {current.isLocal && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
          <p className="text-sm font-medium text-amber-900">Local Setup</p>
          {current.value === "MLX" && (
            <div className="text-xs font-mono bg-amber-100 rounded p-3 text-amber-800 space-y-1">
              <p className="font-sans font-medium text-amber-900 mb-1 not-italic">
                Run these in your Mac terminal (not inside Docker):
              </p>
              <p>pip install mlx-lm</p>
              <p>mlx_lm.server --model {current.defaultModel} --port 8080</p>
            </div>
          )}
          {current.value === "OLLAMA" && (
            <div className="text-xs font-mono bg-amber-100 rounded p-3 text-amber-800 space-y-1">
              <p>brew install ollama</p>
              <p>ollama pull llama3.2-vision</p>
              <p>ollama serve</p>
            </div>
          )}
          {current.value === "LM_STUDIO" && (
            <div className="text-xs font-mono bg-amber-100 rounded p-3 text-amber-800 space-y-1">
              <p>1. Download LM Studio from lmstudio.ai</p>
              <p>2. Download a vision model (e.g. LLaVA)</p>
              <p>3. Local Server → Start Server</p>
            </div>
          )}
          {current.value === "CUSTOM" && (
            <p className="text-xs text-amber-700">Start any OpenAI-compatible server and point the Base URL above to it.</p>
          )}
          {isDocker && (
            <p className="text-xs text-amber-700 border-t border-amber-200 pt-2">
              The server must listen on <span className="font-mono">0.0.0.0</span> (not just{" "}
              <span className="font-mono">127.0.0.1</span>) so Docker can reach it via{" "}
              <span className="font-mono">host.docker.internal</span>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
