"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUpRight, ExternalLink, RefreshCw } from "lucide-react";
import { ROBINHOOD_EXPLORER_URL } from "@/lib/constants";
import type { ScannerResponse } from "@/lib/types";

export default function ScannerPage() {
  const [probe, setProbe] = useState("500");
  const [data, setData] = useState<ScannerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch(`/api/scanner?probe=${encodeURIComponent(probe)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok && !controller.signal.aborted) {
        setData((await res.json()) as ScannerResponse);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [probe]);

  useEffect(() => {
    load();
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  return (
    <div className="space-y-6 pt-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted shadow-pill">
            Robinhood Chain · 4663
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink">
            Stock-Token <span className="r4663-hl">Parity Scanner.</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Scans verified ERC-8056 stock tokens against live Wall Street spot &amp; extended-hours
            prices. Biggest discounts float to the top.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-border bg-surface p-1 font-mono text-xs shadow-pill">
            {["100", "500", "2500"].map((sz) => (
              <button
                key={sz}
                onClick={() => setProbe(sz)}
                className={`rounded-full px-3 py-1 font-semibold transition ${
                  probe === sz
                    ? "bg-ink text-white"
                    : "text-ink-secondary hover:bg-bento hover:text-ink"
                }`}
              >
                ${sz}
              </button>
            ))}
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-4 py-2 font-mono text-xs font-medium text-ink shadow-pill hover:border-border-strong hover:bg-bento disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-emerald-strong" : ""}`} />
            Scan
          </button>
        </div>
      </div>

      {data && !data.rpcReachable && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-signal/25 bg-rose-soft px-4 py-3 text-xs text-rose-signal">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{data.rpcError} Wall Street reference prices are still shown below.</span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-elevated font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-6 py-3.5">Asset</th>
                <th className="px-3 py-3.5 text-right">uiMultiplier()</th>
                <th className="px-3 py-3.5 text-right">Wall St Ref</th>
                <th className="px-3 py-3.5 text-right">Best DEX $/sh</th>
                <th className="px-3 py-3.5 text-right">Parity Delta</th>
                <th className="px-3 py-3.5">Best Venue</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {!data && loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center font-mono text-muted">
                    Scanning verified Robinhood Chain pools…
                  </td>
                </tr>
              )}
              {data?.rows.map((row) => {
                const delta = row.parityDeltaBps;
                const isDiscount = delta !== null && delta <= 0;
                return (
                  <tr key={row.token.address} className="transition hover:bg-bento/60">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-bento font-mono text-[11px] font-bold text-ink">
                          {row.token.symbol.slice(0, 4)}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 font-semibold text-ink">
                            <span>{row.token.symbol}</span>
                            <a
                              href={`${ROBINHOOD_EXPLORER_URL}/token/${row.token.address}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-dim hover:text-indigo-strong"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <div className="text-[11px] text-muted">{row.token.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-right font-mono tabular-nums text-ink">
                      {row.token.uiMultiplier.toFixed(6)}×
                      <div className="text-[10px] text-dim">{row.token.multiplierSource}</div>
                    </td>
                    <td className="px-3 py-4 text-right font-mono tabular-nums">
                      {row.market ? (
                        <div>
                          <div className="font-semibold text-ink">${row.market.price.toFixed(2)}</div>
                          <div className="text-[10px] text-dim">{row.market.session}</div>
                        </div>
                      ) : (
                        <span className="text-dim">—</span>
                      )}
                    </td>
                    <td className="px-3 py-4 text-right font-mono tabular-nums font-semibold text-ink">
                      {row.dexUsdPerShare !== null ? `$${row.dexUsdPerShare.toFixed(2)}` : "—"}
                    </td>
                    <td className="px-3 py-4 text-right font-mono tabular-nums">
                      {delta !== null ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            isDiscount
                              ? "bg-emerald-soft text-emerald-dark"
                              : "bg-rose-soft text-rose-signal"
                          }`}
                        >
                          {delta > 0 ? "+" : ""}
                          {(delta / 100).toFixed(2)}%
                        </span>
                      ) : (
                        <span className="text-dim">—</span>
                      )}
                    </td>
                    <td className="px-3 py-4 font-mono text-[11px] text-ink-secondary">
                      {row.bestVenueLabel ??
                        (row.liquidityLabel === "rpc_unavailable" ? "RPC offline" : "No live pool")}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        href={`/?to=${row.token.symbol}`}
                        className="inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 font-mono text-[11px] font-semibold text-white transition hover:bg-slate-800"
                      >
                        Quote
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
