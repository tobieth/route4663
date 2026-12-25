"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, ShieldCheck, X } from "lucide-react";
import { ROBINHOOD_EXPLORER_URL } from "@/lib/constants";
import type { QuoteResponse } from "@/lib/types";
import { ReceiptPrism3D } from "./Vectors3D";

interface ReceiptModalProps {
  quote: QuoteResponse;
  onClose: () => void;
  /** Optional confirmed on-chain transaction hash */
  txHash?: string | null;
  executionTarget?: "Route4663" | "SwapRouter02" | null;
}

export function ReceiptModal({
  quote,
  onClose,
  txHash,
  executionTarget,
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const best = quote.bestRoute;
  if (!best) return null;

  const isConfirmed = Boolean(txHash);
  const isSavingsPositive =
    quote.savingsVsWorst.usdValue !== null && quote.savingsVsWorst.usdValue > 0.0001;

  const parityBps = best.parityDeltaBps ?? null;
  const shareText = [
    `Route4663 · StockDex ${isConfirmed ? "Confirmed Swap Receipt" : "Quote Receipt"} (Chain 4663)`,
    `Route: ${best.pathLabels.join(" → ")} via ${best.label}`,
    `Input: ${best.amountInFormatted} ${quote.fromToken.symbol}`,
    `Output: ${best.amountOutFormatted} ${quote.toToken.symbol}${
      best.uiSharesFormatted ? ` (${best.uiSharesFormatted} UI shares)` : ""
    }`,
    best.effectiveUsdPerShare
      ? `Effective Price: $${best.effectiveUsdPerShare.toFixed(2)} / share`
      : null,
    quote.savingsVsWorst.amountOut
      ? `Advantage vs worst venue: +${quote.savingsVsWorst.amountOut}${
          quote.savingsVsWorst.usdValue
            ? ` ($${quote.savingsVsWorst.usdValue.toFixed(2)})`
            : ""
        }`
      : null,
    txHash ? `Tx: ${ROBINHOOD_EXPLORER_URL}/tx/${txHash}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface shadow-float"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-ink-secondary">
            {isConfirmed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-strong" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-strong" />
            )}
            <span>{isConfirmed ? "SWAP CONFIRMED ON 4663" : "EXECUTION RECEIPT"}</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-muted hover:bg-bento hover:text-ink"
            aria-label="Close receipt modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div
            className="relative overflow-hidden rounded-2xl border border-border bg-canvas p-5"
            style={{
              backgroundImage:
                "radial-gradient(circle at 95% 8%, rgba(6,182,212,0.14), transparent 55%), radial-gradient(circle at 10% 95%, rgba(16,185,129,0.10), transparent 55%)",
            }}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[11px] font-bold tracking-wider text-ink">
                  ROUTE<span className="text-emerald-strong">4663</span> · STOCKDEX
                </div>
                <span
                  className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    isConfirmed
                      ? "bg-ink text-emerald-signal"
                      : "bg-emerald-soft text-emerald-dark"
                  }`}
                >
                  {isConfirmed
                    ? `EXECUTED · ${executionTarget ?? "ON-CHAIN"}`
                    : "BEST LIVE FILL"}
                </span>
              </div>
              <ReceiptPrism3D className="h-11 w-11 shrink-0" />
            </div>

            <div className="mt-4 border-b border-dashed border-border-strong pb-4">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Winning Venue
              </div>
              <div className="mt-0.5 text-lg font-bold tracking-tight text-ink">
                {best.label}
              </div>
              <div className="mt-0.5 font-mono text-xs text-ink-secondary">
                {best.pathLabels.join("  →  ")}
              </div>
            </div>

            <div className="mt-4 space-y-2.5 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-muted">You paid</span>
                <span className="tabular-nums text-ink">
                  {best.amountInFormatted} {quote.fromToken.symbol}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{isConfirmed ? "Received" : "Estimated output"}</span>
                <span className="tabular-nums font-bold text-emerald-dark">
                  {best.amountOutFormatted} {quote.toToken.symbol}
                </span>
              </div>
              {best.uiSharesFormatted && (
                <div className="flex justify-between">
                  <span className="text-muted">ERC-8056 UI shares</span>
                  <span className="tabular-nums text-ink">{best.uiSharesFormatted}</span>
                </div>
              )}
              {best.effectiveUsdPerShare !== null &&
                best.effectiveUsdPerShare !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-muted">Effective price / share</span>
                    <span className="tabular-nums text-ink">
                      ${best.effectiveUsdPerShare.toFixed(2)}
                    </span>
                  </div>
                )}
              {quote.marketParity.stockMarket && (
                <div className="flex justify-between">
                  <span className="text-muted">
                    Wall St ({quote.marketParity.stockMarket.session})
                  </span>
                  <span className="tabular-nums text-ink-secondary">
                    ${quote.marketParity.stockMarket.price.toFixed(2)}
                    {parityBps !== null && (
                      <span
                        className={`ml-1.5 font-semibold ${
                          parityBps <= 0 ? "text-emerald-strong" : "text-rose-signal"
                        }`}
                      >
                        ({parityBps > 0 ? "+" : ""}
                        {(parityBps / 100).toFixed(2)}%)
                      </span>
                    )}
                  </span>
                </div>
              )}
              {txHash ? (
                <div className="flex justify-between">
                  <span className="text-muted">Tx Hash</span>
                  <a
                    href={`${ROBINHOOD_EXPLORER_URL}/tx/${txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-strong hover:underline"
                  >
                    {txHash.slice(0, 8)}…{txHash.slice(-6)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-muted">Block</span>
                  <span className="tabular-nums text-ink-secondary">
                    #{quote.blockNumber ?? "—"}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-5 rounded-xl bg-ink p-3.5 text-white">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Saved vs worst live venue
              </div>
              {quote.savingsVsWorst.amountOut ? (
                <div className="mt-1 flex items-baseline justify-between font-mono">
                  <span className="text-base font-bold tabular-nums text-emerald-signal">
                    +{quote.savingsVsWorst.amountOut}
                  </span>
                  {isSavingsPositive && quote.savingsVsWorst.usdValue !== null && (
                    <span className="text-xs tabular-nums text-slate-300">
                      ≈ ${quote.savingsVsWorst.usdValue.toFixed(2)}
                    </span>
                  )}
                </div>
              ) : (
                <div className="mt-1 text-xs text-slate-300">
                  Routed via verified on-chain liquidity on Robinhood Chain (4663).
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={handleCopy}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-signal" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied Receipt Text" : "Copy Share Text"}
            </button>
            {txHash ? (
              <a
                href={`${ROBINHOOD_EXPLORER_URL}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 py-3 text-xs font-semibold text-ink transition hover:border-border-strong hover:bg-bento"
              >
                Tx
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : best.poolAddress ? (
              <a
                href={`${ROBINHOOD_EXPLORER_URL}/address/${best.poolAddress}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-4 py-3 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-bento"
              >
                Pool
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
          <p className="mt-3 text-center text-[11px] text-dim">
            {isConfirmed
              ? "Verified on Robinhood Chain (4663) Blockscout."
              : "Quote preview — connect a wallet on Chain 4663 to execute live."}
          </p>
        </div>
      </div>
    </div>
  );
}
