"use client";

import { useState } from "react";
import { Bot, Check, Copy, Play } from "lucide-react";

const SAMPLE_PAYLOADS: Record<string, object> = {
  "tools/list": {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/list",
  },
  list_stock_tokens: {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: { name: "list_stock_tokens", arguments: {} },
  },
  quote_best_fill: {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "quote_best_fill",
      arguments: { from: "USDG", to: "NVDA", amount: "500", mode: "spend" },
    },
  },
  scan_market_parity: {
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "scan_market_parity",
      arguments: { probeSizeUsdg: "500" },
    },
  },
};

export default function McpPage() {
  const [selected, setSelected] = useState("quote_best_fill");
  const [output, setOutput] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const runTest = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(SAMPLE_PAYLOADS[selected]),
      });
      const json = await res.json();
      setOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setOutput(err instanceof Error ? err.message : "Request failed");
    } finally {
      setRunning(false);
    }
  };

  const curlSnippet = `curl -X POST http://localhost:3000/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(SAMPLE_PAYLOADS[selected])}'`;

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6 pt-2">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-mono text-[11px] font-semibold text-indigo-strong shadow-pill">
          <Bot className="h-3.5 w-3.5" />
          <span>JSON-RPC 2.0 · /api/mcp</span>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink">
          AI Agent &amp; <span className="r4663-hl">MCP Console.</span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
          Let Claude, Cursor, or automated trading agents query ERC-8056{" "}
          <code className="rounded bg-bento px-1.5 py-0.5 font-mono text-xs text-ink">
            uiMultiplier()
          </code>{" "}
          readings, live best-fill quotes, and Wall Street parity on Robinhood Chain.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted">
              Select Tool Call
            </h2>
            <div className="mt-3 space-y-2">
              {Object.keys(SAMPLE_PAYLOADS).map((key) => (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-left font-mono text-xs font-medium transition ${
                    selected === key
                      ? "border-ink bg-ink text-white shadow-sm"
                      : "border-border bg-bento text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                Request Body
              </div>
              <pre className="overflow-x-auto rounded-2xl border border-border bg-bento p-3.5 font-mono text-[11px] text-ink">
                {JSON.stringify(SAMPLE_PAYLOADS[selected], null, 2)}
              </pre>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={runTest}
                disabled={running}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 text-emerald-signal" />
                {running ? "Calling /api/mcp…" : "Run Live Call"}
              </button>
              <button
                onClick={copyCurl}
                className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-3 text-xs font-semibold text-ink hover:bg-bento"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-strong" /> : <Copy className="h-3.5 w-3.5" />}
                cURL
              </button>
            </div>
          </div>
        </div>

        {/* Deliberate dark obsidian terminal panel for contrast — matches usegap telemetry aesthetic */}
        <div className="lg:col-span-7">
          <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-ink bg-ink shadow-float">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 font-mono text-xs text-slate-300">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-signal" />
                Live JSON-RPC Output
              </span>
              <span className="text-[10px] text-slate-400">POST /api/mcp</span>
            </div>
            <pre className="max-h-[540px] flex-1 overflow-auto p-5 font-mono text-[11px] leading-relaxed text-emerald-soft">
              {output || '// Click "Run Live Call" to query /api/mcp on Robinhood Chain (4663).'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
