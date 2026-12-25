"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDownUp,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Receipt,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  ALL_VERIFIED_TOKENS,
  ROBINHOOD_EXPLORER_URL,
  VERIFIED_STOCK_TOKENS,
  type TokenConfig,
} from "@/lib/constants";
import type { QuoteResponse, RouteQuote } from "@/lib/types";
import { ReceiptModal } from "./ReceiptModal";
import { HeroRouter3D, VenueStack3D } from "./Vectors3D";

const QUICK_SIZES = ["100", "500", "1000", "5000"];

function formatBpsPct(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return "—";
  const pct = bps / 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

function StatusBadge({ status }: { status: RouteQuote["status"] }) {
  switch (status) {
    case "live":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-dark">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-signal" />
          LIVE
        </span>
      );
    case "unconfigured":
      return (
        <span className="rounded-full bg-amber-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-signal">
          KEY NEEDED
        </span>
      );
    case "pending_adapter":
      return (
        <span className="rounded-full border border-border bg-bento px-2.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
          PHASE 2
        </span>
      );
    case "no_pool":
      return (
        <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 font-mono text-[10px] text-dim">
          NO POOL
        </span>
      );
    default:
      return (
        <span className="rounded-full bg-rose-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-rose-signal">
          UNAVAILABLE
        </span>
      );
  }
}

export function SwapDesk() {
  const searchParams = useSearchParams();
  const initialFrom = searchParams.get("from")?.trim() || "USDG";
  const initialTo = searchParams.get("to")?.trim() || "NVDA";

  const [fromSymbol, setFromSymbol] = useState(initialFrom);
  const [toSymbol, setToSymbol] = useState(
    initialTo.toLowerCase() === initialFrom.toLowerCase() ? "NVDA" : initialTo,
  );
  const [amount, setAmount] = useState("500");
  const [mode, setMode] = useState<"spend" | "shares">("spend");
  const [customTokenInput, setCustomTokenInput] = useState("");
  const [showCustomLookup, setShowCustomLookup] = useState(false);

  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(20);
  const [showReceipt, setShowReceipt] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const fromTokenCfg = useMemo<TokenConfig | undefined>(
    () =>
      ALL_VERIFIED_TOKENS.find(
        (t) =>
          t.symbol.toLowerCase() === fromSymbol.toLowerCase() ||
          t.address.toLowerCase() === fromSymbol.toLowerCase(),
      ),
    [fromSymbol],
  );
  const toTokenCfg = useMemo<TokenConfig | undefined>(
    () =>
      ALL_VERIFIED_TOKENS.find(
        (t) =>
          t.symbol.toLowerCase() === toSymbol.toLowerCase() ||
          t.address.toLowerCase() === toSymbol.toLowerCase(),
      ),
    [toSymbol],
  );

  const stockSideExists =
    fromTokenCfg?.kind === "stock" ||
    toTokenCfg?.kind === "stock" ||
    quote?.fromToken.kind === "stock" ||
    quote?.toToken.kind === "stock";

  const fetchQuote = useCallback(async () => {
    const trimmed = amount.trim();
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      abortRef.current?.abort();
      setQuote(null);
      setError("Enter a positive amount.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams({
        from: fromSymbol,
        to: toSymbol,
        amount: trimmed,
        mode,
      });
      const res = await fetch(`/api/quote?${sp.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setError(data?.error ?? "Failed to fetch quote");
        setQuote(null);
      } else {
        setQuote(data as QuoteResponse);
        setSecondsLeft((data as QuoteResponse).ttlSeconds || 20);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setError("Network error while requesting live quotes.");
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [fromSymbol, toSymbol, amount, mode]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchQuote();
    }, 250);
    return () => {
      clearTimeout(t);
      abortRef.current?.abort();
    };
  }, [fetchQuote]);

  useEffect(() => {
    if (!quote) return;
    const id = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(quote.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    }, 1000);
    return () => clearInterval(id);
  }, [quote]);

  const handleFlip = () => {
    setQuote(null);
    setFromSymbol(toSymbol);
    setToSymbol(fromSymbol);
    setMode("spend");
  };

  const handleSelectStockPill = (symbol: string) => {
    setQuote(null);
    if (fromSymbol === symbol) {
      setFromSymbol("USDG");
    }
    setToSymbol(symbol);
    setMode("spend");
  };

  const handleModeChange = (nextMode: "spend" | "shares") => {
    if (nextMode === mode) return;
    setQuote(null);
    setMode(nextMode);
    if (nextMode === "shares") {
      setAmount("2");
    } else if (fromTokenCfg?.kind === "stable") {
      setAmount("500");
    }
  };

  const handleApplyCustomToken = () => {
    const val = customTokenInput.trim();
    if (!val) return;
    setToSymbol(val);
    setShowCustomLookup(false);
    setCustomTokenInput("");
  };

  const best = quote?.bestRoute ?? null;
  const stockMarket = quote?.marketParity.stockMarket ?? null;
  const parityBps = best?.parityDeltaBps ?? null;
  const activeStockInfo =
    quote?.toToken.kind === "stock"
      ? quote.toToken
      : quote?.fromToken.kind === "stock"
        ? quote.fromToken
        : null;

  return (
    <div className="space-y-12">
      {/* Editorial Hero with 3D Isometric Routing Vector */}
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-12 lg:gap-6">
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-mono text-[11px] font-medium text-ink-secondary shadow-pill">
            <span className="h-2 w-2 rounded-full bg-indigo-signal" />
            <span>
              Robinhood Chain (4663)
              {quote?.blockNumber ? ` · #${Number(quote.blockNumber).toLocaleString("en-US")}` : ""}
              {stockMarket ? ` · ${stockMarket.session}` : ""}
            </span>
          </div>

          <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[52px]">
            Route every <span className="r4663-hl">4663 stock</span> to its best live fill.
          </h1>

          <p className="max-w-xl text-[15px] leading-relaxed text-ink-secondary">
            Compare Uniswap V3 pools, 2-hop WETH routes, and optional 0x RFQ quotes side by side —
            automatically normalized with on-chain ERC-8056{" "}
            <code className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              uiMultiplier()
            </code>{" "}
            against live Wall Street spot prices.
          </p>

          {best && stockMarket && (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-emerald-soft px-3.5 py-1.5 text-xs font-medium text-emerald-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-signal" />
              <span>
                Live {activeStockInfo?.symbol ?? toSymbol}:{" "}
                <strong className="font-mono">
                  ${best.effectiveUsdPerShare?.toFixed(2) ?? "—"}
                </strong>{" "}
                vs Wall St{" "}
                <strong className="font-mono">${stockMarket.price.toFixed(2)}</strong>
                {parityBps !== null && ` (${formatBpsPct(parityBps)})`} · {best.label}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#desk"
              className="group inline-flex h-[48px] items-center gap-3 rounded-full bg-ink pl-6 pr-2 text-sm font-semibold text-white shadow-float transition hover:bg-slate-800"
            >
              <span>Compare Quotes</span>
              <span className="r4663-prism-btn flex h-8 w-8 items-center justify-center rounded-full text-white transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="h-4 w-4" />
              </span>
            </a>
            <button
              onClick={fetchQuote}
              disabled={loading}
              className="inline-flex h-[48px] items-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-medium text-ink shadow-pill transition hover:border-border-strong hover:bg-bento disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 text-ink-secondary ${loading ? "animate-spin text-emerald-strong" : ""}`}
              />
              <span>{loading ? "Quoting…" : "Refresh Live"}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <HeroRouter3D />
        </div>
      </section>

      {/* Protocol Spec Strip */}
      <section className="grid grid-cols-2 divide-y divide-border rounded-3xl border border-border bg-surface shadow-pill sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: "Stock Registry", value: "7 Verified", sub: "Plus custom 0x lookup" },
          { label: "Pricing Standard", value: "ERC-8056", sub: "Live uiMultiplier() reads" },
          { label: "Live Venues", value: "Uni V3 + 2-Hop", sub: "0x RFQ & Rialto ready" },
          { label: "Custody Risk", value: "Zero (Phase 1)", sub: "No wallet required" },
        ].map((item) => (
          <div key={item.label} className="p-5 sm:p-6">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              {item.label}
            </div>
            <div className="mt-1.5 text-lg font-bold tracking-tight text-ink">{item.value}</div>
            <div className="mt-0.5 text-xs text-dim">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Interactive Best-Fill Desk */}
      <section id="desk" className="scroll-mt-24 space-y-5">
        {/* Quick Stock Ticker Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {VERIFIED_STOCK_TOKENS.map((t) => {
              const selected =
                toSymbol.toLowerCase() === t.symbol.toLowerCase() ||
                fromSymbol.toLowerCase() === t.symbol.toLowerCase();
              return (
                <button
                  key={t.address}
                  onClick={() => handleSelectStockPill(t.symbol)}
                  className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                    selected
                      ? "bg-ink text-white shadow-pill"
                      : "border border-border bg-surface text-ink-secondary shadow-pill hover:border-border-strong hover:text-ink"
                  }`}
                >
                  {t.symbol}
                </button>
              );
            })}
          </div>

          <button
            onClick={fetchQuote}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink-secondary shadow-pill hover:border-border-strong hover:text-ink disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin text-emerald-strong" : ""}`} />
            {loading ? "Refreshing…" : "Refresh Quotes"}
          </button>
        </div>

        {/* Desk Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Elevated White Swap Ticket */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-3xl border border-border bg-surface p-5 shadow-float sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Route Ticket
                </span>
                {stockSideExists && (
                  <div className="flex rounded-full border border-border bg-bento p-0.5 font-mono text-[11px]">
                    <button
                      onClick={() => handleModeChange("spend")}
                      className={`rounded-full px-3 py-1 font-medium transition ${
                        mode === "spend"
                          ? "bg-ink text-white shadow-sm"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Spend
                    </button>
                    <button
                      onClick={() => handleModeChange("shares")}
                      className={`rounded-full px-3 py-1 font-medium transition ${
                        mode === "shares"
                          ? "bg-ink text-white shadow-sm"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Exact Shares
                    </button>
                  </div>
                )}
              </div>

              {/* From Input Well */}
              <div className="rounded-2xl border border-border/80 bg-bento p-4">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {mode === "shares" && toTokenCfg?.kind === "stock"
                      ? "You pay (quoted est.)"
                      : mode === "shares"
                        ? "Shares to sell (ERC-8056 UI)"
                        : "You pay"}
                  </span>
                  <select
                    value={
                      ALL_VERIFIED_TOKENS.some((t) => t.symbol === fromSymbol)
                        ? fromSymbol
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        const next = e.target.value;
                        if (next === toSymbol) setToSymbol(fromSymbol);
                        setFromSymbol(next);
                      }
                    }}
                    className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink shadow-pill focus:border-emerald-signal focus:outline-none"
                  >
                    {ALL_VERIFIED_TOKENS.map((t) => (
                      <option key={t.address} value={t.symbol}>
                        {t.symbol} {t.kind === "stock" ? "• Stock" : ""}
                      </option>
                    ))}
                    {!ALL_VERIFIED_TOKENS.some((t) => t.symbol === fromSymbol) && (
                      <option value="__custom__">
                        {quote?.fromToken.symbol ?? "Custom"}
                      </option>
                    )}
                  </select>
                </div>

                {mode === "shares" && toTokenCfg?.kind === "stock" ? (
                  <div className="mt-3 font-mono text-3xl font-bold tabular-nums text-ink-secondary">
                    {best ? best.amountInFormatted : loading ? "…" : "—"}
                    <span className="ml-2 text-xs font-medium text-muted">{fromSymbol}</span>
                  </div>
                ) : (
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="mt-3 w-full bg-transparent font-mono text-3xl font-bold tabular-nums text-ink placeholder:text-dim focus:outline-none"
                  />
                )}

                {mode === "spend" && fromTokenCfg?.kind === "stable" && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {QUICK_SIZES.map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setAmount(sz)}
                        className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition ${
                          amount === sz
                            ? "bg-ink text-white"
                            : "border border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                        }`}
                      >
                        ${sz}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Flip Button */}
              <div className="relative z-10 -my-3.5 flex justify-center">
                <button
                  onClick={handleFlip}
                  aria-label="Flip tokens"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink-secondary shadow-card transition hover:scale-105 hover:border-ink hover:text-ink"
                >
                  <ArrowDownUp className="h-4 w-4" />
                </button>
              </div>

              {/* To Output Well */}
              <div className="rounded-2xl border border-border/80 bg-bento p-4">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {mode === "shares" && toTokenCfg?.kind === "stock"
                      ? "Exact UI shares (ERC-8056)"
                      : "Best live output"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={
                        ALL_VERIFIED_TOKENS.some((t) => t.symbol === toSymbol)
                          ? toSymbol
                          : "__custom__"
                      }
                      onChange={(e) => {
                        if (e.target.value !== "__custom__") {
                          const next = e.target.value;
                          if (next === fromSymbol) setFromSymbol(toSymbol);
                          setToSymbol(next);
                        }
                      }}
                      className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink shadow-pill focus:border-emerald-signal focus:outline-none"
                    >
                      {ALL_VERIFIED_TOKENS.map((t) => (
                        <option key={t.address} value={t.symbol}>
                          {t.symbol} {t.kind === "stock" ? "• Stock" : ""}
                        </option>
                      ))}
                      {!ALL_VERIFIED_TOKENS.some((t) => t.symbol === toSymbol) && (
                        <option value="__custom__">
                          {quote?.toToken.symbol ?? "Custom"}
                        </option>
                      )}
                    </select>
                    <button
                      onClick={() => setShowCustomLookup((v) => !v)}
                      title="Paste custom 0x address on Chain 4663"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-pill hover:border-border-strong hover:text-ink"
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {mode === "shares" && toTokenCfg?.kind === "stock" ? (
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="1.0"
                    className="mt-3 w-full bg-transparent font-mono text-3xl font-bold tabular-nums text-emerald-strong placeholder:text-dim focus:outline-none"
                  />
                ) : (
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <div className="font-mono text-3xl font-bold tabular-nums text-emerald-dark">
                      {best ? best.amountOutFormatted : loading ? "…" : "—"}
                    </div>
                    {best?.uiSharesFormatted && quote?.toToken.kind === "stock" && (
                      <span className="rounded-full bg-indigo-soft px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-indigo-strong">
                        {best.uiSharesFormatted} UI sh
                      </span>
                    )}
                  </div>
                )}

                {showCustomLookup && (
                  <div className="mt-3 flex gap-2 border-t border-border pt-3">
                    <input
                      type="text"
                      value={customTokenInput}
                      onChange={(e) => setCustomTokenInput(e.target.value)}
                      placeholder="Paste 0x token address on Chain 4663…"
                      className="flex-1 rounded-full border border-border bg-surface px-3 py-1.5 font-mono text-xs text-ink placeholder:text-dim focus:border-ink focus:outline-none"
                    />
                    <button
                      onClick={handleApplyCustomToken}
                      className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Load
                    </button>
                  </div>
                )}
              </div>

              {/* ERC-8056 & Parity Summary */}
              <div className="mt-4 space-y-2.5 rounded-2xl border border-border bg-surface-elevated p-4 font-mono text-xs">
                {activeStockInfo && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted">
                      {activeStockInfo.symbol} uiMultiplier()
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums font-medium text-ink">
                      {activeStockInfo.uiMultiplier.toFixed(6)}×
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${
                          activeStockInfo.multiplierSource === "erc8056_onchain"
                            ? "bg-emerald-soft text-emerald-dark"
                            : "bg-bento text-muted"
                        }`}
                      >
                        {activeStockInfo.multiplierSource === "erc8056_onchain"
                          ? "on-chain"
                          : activeStockInfo.multiplierSource === "rpc_unavailable"
                            ? "offline"
                            : "1.0"}
                      </span>
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-muted">
                    Wall St ref {stockMarket ? `(${stockMarket.session})` : ""}
                  </span>
                  <span className="tabular-nums font-medium text-ink">
                    {stockMarket ? `$${stockMarket.price.toFixed(2)}` : "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted">Best DEX price / share</span>
                  <span className="flex items-center gap-1.5 tabular-nums font-semibold text-ink">
                    {best?.effectiveUsdPerShare
                      ? `$${best.effectiveUsdPerShare.toFixed(2)}`
                      : "—"}
                    {parityBps !== null && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          parityBps <= 0
                            ? "bg-emerald-soft text-emerald-dark"
                            : "bg-rose-soft text-rose-signal"
                        }`}
                      >
                        {parityBps <= 0 ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <TrendingUp className="h-3 w-3" />
                        )}
                        {formatBpsPct(parityBps)}
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2.5">
                  <span className="flex items-center gap-1.5 text-muted">
                    <Clock className="h-3.5 w-3.5" />
                    Quote freshness
                  </span>
                  <span
                    className={`tabular-nums font-medium ${
                      secondsLeft <= 5 ? "text-amber-signal" : "text-ink-secondary"
                    }`}
                  >
                    {quote
                      ? secondsLeft > 0
                        ? `Expires in ${secondsLeft}s`
                        : "Stale — refresh"
                      : "—"}
                  </span>
                </div>
              </div>

              {error && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-signal/20 bg-rose-soft px-3.5 py-2.5 text-xs text-rose-signal">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {quote && !quote.rpcReachable && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-signal/20 bg-rose-soft px-3.5 py-2.5 text-xs text-rose-signal">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {quote.rpcError} No mock prices are shown — connect an outbound RPC to load live pools.
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  onClick={() => setShowReceipt(true)}
                  disabled={!best}
                  className="flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-xs font-semibold text-white shadow-pill transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Receipt className="h-4 w-4" />
                  <span>Preview Receipt</span>
                </button>
                <button
                  disabled
                  title="Non-custodial Route4663.sol execution launches in Phase 2"
                  className="flex items-center justify-center gap-2 rounded-full border border-border bg-bento px-4 py-3 text-xs font-semibold text-muted"
                >
                  <Layers className="h-4 w-4" />
                  <span>Swap (Phase 2)</span>
                </button>
              </div>
            </div>

            {/* Savings Callout Card */}
            {best && quote?.savingsVsWorst.amountOut && (
              <div className="flex items-center justify-between rounded-2xl border border-emerald-signal/25 bg-emerald-soft/75 px-5 py-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-dark">
                    Saved vs worst live venue
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
                    +{quote.savingsVsWorst.amountOut}
                    {quote.savingsVsWorst.bps !== null && (
                      <span className="ml-2 text-xs text-emerald-dark">
                        (+{(quote.savingsVsWorst.bps / 100).toFixed(2)}%)
                      </span>
                    )}
                  </div>
                </div>
                {quote.savingsVsWorst.usdValue !== null && (
                  <div className="font-mono text-xl font-bold tabular-nums text-emerald-dark">
                    +${quote.savingsVsWorst.usdValue.toFixed(2)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Crisp White Venue Comparison Matrix */}
          <div className="lg:col-span-7">
            <div className="h-full overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
              <div className="flex items-center justify-between border-b border-border px-6 py-4">
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                    All Live 4663 Venues &amp; Pools
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Ranked by net output after ERC-8056 scaling · Zero mocked routes
                  </p>
                </div>
                {quote?.blockNumber && (
                  <span className="rounded-full border border-border bg-bento px-3 py-1 font-mono text-[11px] font-medium tabular-nums text-ink-secondary">
                    #{Number(quote.blockNumber).toLocaleString("en-US")}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-surface-elevated font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-6 py-3.5">Venue / Route</th>
                      <th className="px-3 py-3.5">Status</th>
                      <th className="px-3 py-3.5 text-right">
                        {mode === "shares" && toTokenCfg?.kind === "stock"
                          ? `Pay (${fromSymbol})`
                          : `Output (${quote?.toToken.symbol ?? toSymbol})`}
                      </th>
                      <th className="px-3 py-3.5 text-right">$/Share</th>
                      <th className="px-3 py-3.5 text-right">vs Wall St</th>
                      <th className="px-6 py-3.5 text-right">Gas Est.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {!quote && loading && (
                      <tr>
                        <td colSpan={6} className="px-6 py-14 text-center font-mono text-xs text-muted">
                          Scanning Uniswap V3 pools &amp; ERC-8056 multipliers on Chain 4663…
                        </td>
                      </tr>
                    )}

                    {quote?.routes.map((route) => {
                      const isBest = Boolean(route.isBest);
                      return (
                        <tr
                          key={route.id}
                          className={`transition ${
                            isBest
                              ? "bg-emerald-soft/45"
                              : route.status === "live"
                                ? "hover:bg-bento/60"
                                : "opacity-65"
                          }`}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-start gap-2">
                              {isBest && (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-strong" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                                  <span>{route.label}</span>
                                  {isBest && (
                                    <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-white">
                                      BEST
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                                  <span>{route.pathLabels.join(" → ")}</span>
                                  {route.poolAddress && (
                                    <a
                                      href={`${ROBINHOOD_EXPLORER_URL}/address/${route.poolAddress}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-0.5 text-indigo-strong hover:underline"
                                    >
                                      {route.poolAddress.slice(0, 6)}…
                                      {route.poolAddress.slice(-4)}
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                                {route.statusReason && (
                                  <div className="mt-0.5 text-[11px] text-dim">
                                    {route.statusReason}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-4">
                            <StatusBadge status={route.status} />
                          </td>
                          <td className="px-3 py-4 text-right font-mono tabular-nums">
                            {route.status === "live" ? (
                              <span
                                className={
                                  isBest
                                    ? "font-bold text-emerald-dark"
                                    : "font-medium text-ink"
                                }
                              >
                                {mode === "shares" && toTokenCfg?.kind === "stock"
                                  ? route.amountInFormatted
                                  : route.amountOutFormatted}
                              </span>
                            ) : (
                              <span className="text-dim">—</span>
                            )}
                          </td>
                          <td className="px-3 py-4 text-right font-mono tabular-nums font-medium text-ink">
                            {route.effectiveUsdPerShare
                              ? `$${route.effectiveUsdPerShare.toFixed(2)}`
                              : "—"}
                          </td>
                          <td className="px-3 py-4 text-right font-mono tabular-nums">
                            {route.parityDeltaBps !== null &&
                            route.parityDeltaBps !== undefined ? (
                              <span
                                className={`rounded-full px-2 py-0.5 font-semibold ${
                                  route.parityDeltaBps <= 0
                                    ? "bg-emerald-soft text-emerald-dark"
                                    : "bg-rose-soft text-rose-signal"
                                }`}
                              >
                                {formatBpsPct(route.parityDeltaBps)}
                              </span>
                            ) : (
                              <span className="text-dim">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right font-mono tabular-nums text-muted">
                            {route.gasCostUsd !== null && route.gasCostUsd !== undefined
                              ? `$${route.gasCostUsd < 0.01 ? "<0.01" : route.gasCostUsd.toFixed(3)}`
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-border bg-surface-elevated px-6 py-3.5 text-[11px] text-muted">
                <strong className="text-ink">Pricing math:</strong> Raw pool outputs are normalized
                via ERC-8056{" "}
                <code className="rounded bg-bento px-1 py-0.5 font-mono text-ink">
                  rawOut × uiMultiplier / 1e18
                </code>{" "}
                before computing effective <code className="font-mono text-ink">$/share</code>.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 4-Layer 3D Architecture Stack */}
      <section>
        <VenueStack3D />
      </section>

      {showReceipt && quote && (
        <ReceiptModal quote={quote} onClose={() => setShowReceipt(false)} />
      )}
    </div>
  );
}
