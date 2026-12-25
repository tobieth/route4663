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
  History,
  Loader2,
  Receipt,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatUnits, stringToHex, type Address, type Hex } from "viem";
import {
  ALL_VERIFIED_TOKENS,
  CONTRACTS,
  ROBINHOOD_EXPLORER_URL,
  VERIFIED_STOCK_TOKENS,
  type TokenConfig,
} from "@/lib/constants";
import {
  ERC20_TRADE_ABI,
  getConfiguredRouterAddress,
  ROUTE4663_ABI,
  SWAP_ROUTER_02_ABI,
} from "@/lib/routerAbi";
import type { ExecutedTradeRecord, QuoteResponse, RouteQuote } from "@/lib/types";
import {
  getBrowserPublicClient,
  getBrowserWalletClient,
  getInjectedProvider,
  humanizeWalletError,
} from "@/lib/wallet";
import { ReceiptModal } from "./ReceiptModal";
import { HeroRouter3D, VenueStack3D } from "./Vectors3D";
import { useWallet } from "./WalletContext";

const QUICK_SIZES = ["100", "500", "1000", "5000"];
const SLIPPAGE_PRESETS = [25, 50, 100]; // bps: 0.25%, 0.50%, 1.00%
const DEADLINE_PRESETS = [2, 5, 15]; // minutes
const TRADES_STORAGE_KEY = "route4663_recent_trades_v1";
const ELIGIBILITY_KEY = "route4663_eligibility_ack_v1";

function formatBpsPct(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return "—";
  const pct = bps / 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

function toBytes32Tag(str: string): Hex {
  return stringToHex(str.slice(0, 31), { size: 32 });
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
          PARTNER RFQ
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

  const wallet = useWallet();
  const configuredRouter = useMemo(() => getConfiguredRouterAddress(), []);
  const executionSpender: Address = configuredRouter ?? CONTRACTS.uniswapV3SwapRouter02;
  const executionLabel: "Route4663" | "SwapRouter02" = configuredRouter
    ? "Route4663"
    : "SwapRouter02";

  const [fromSymbol, setFromSymbol] = useState(initialFrom);
  const [toSymbol, setToSymbol] = useState(
    initialTo.toLowerCase() === initialFrom.toLowerCase() ? "NVDA" : initialTo,
  );
  const [amount, setAmount] = useState("500");
  const [mode, setMode] = useState<"spend" | "shares">("spend");
  const [customTokenInput, setCustomTokenInput] = useState("");
  const [showCustomLookup, setShowCustomLookup] = useState(false);

  // Execution settings
  const [slippageBps, setSlippageBps] = useState<number>(50); // 0.50%
  const [deadlineMin, setDeadlineMin] = useState<number>(5);
  const [showSettings, setShowSettings] = useState(false);

  // Quote state
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(20);
  const abortRef = useRef<AbortController | null>(null);

  // Wallet balance & allowance state
  const [fromBalanceRaw, setFromBalanceRaw] = useState<bigint | null>(null);
  const [fromAllowanceRaw, setFromAllowanceRaw] = useState<bigint | null>(null);
  const [ethBalanceRaw, setEthBalanceRaw] = useState<bigint | null>(null);

  // Transaction flow state
  const [txPhase, setTxPhase] = useState<"idle" | "approving" | "swapping" | "confirming">("idle");
  const [txError, setTxError] = useState<string | null>(null);
  const [confirmedTxHash, setConfirmedTxHash] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptSnapshot, setReceiptSnapshot] = useState<QuoteResponse | null>(null);

  // Eligibility acknowledgment & local trade history
  const [eligibilityAck, setEligibilityAck] = useState(false);
  const [showEligibilityModal, setShowEligibilityModal] = useState(false);
  const [recentTrades, setRecentTrades] = useState<ExecutedTradeRecord[]>([]);

  useEffect(() => {
    try {
      setEligibilityAck(localStorage.getItem(ELIGIBILITY_KEY) === "1");
      const raw = localStorage.getItem(TRADES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ExecutedTradeRecord[];
        if (Array.isArray(parsed)) setRecentTrades(parsed.slice(0, 10));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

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

  // Live wallet balances & allowance
  const activeFromAddress = quote?.fromToken.address ?? fromTokenCfg?.address ?? null;
  const activeFromDecimals = quote?.fromToken.decimals ?? fromTokenCfg?.decimals ?? 18;

  const refreshBalances = useCallback(async () => {
    if (!wallet.address || !activeFromAddress) {
      setFromBalanceRaw(null);
      setFromAllowanceRaw(null);
      setEthBalanceRaw(null);
      return;
    }
    try {
      const client = getBrowserPublicClient();
      const [bal, allow, ethBal] = await Promise.all([
        client.readContract({
          address: activeFromAddress,
          abi: ERC20_TRADE_ABI,
          functionName: "balanceOf",
          args: [wallet.address],
        }),
        client.readContract({
          address: activeFromAddress,
          abi: ERC20_TRADE_ABI,
          functionName: "allowance",
          args: [wallet.address, executionSpender],
        }),
        client.getBalance({ address: wallet.address }),
      ]);
      setFromBalanceRaw(bal);
      setFromAllowanceRaw(allow);
      setEthBalanceRaw(ethBal);
    } catch {
      // ignore transient rpc errors
    }
  }, [wallet.address, activeFromAddress, executionSpender]);

  useEffect(() => {
    refreshBalances();
  }, [refreshBalances, confirmedTxHash]);

  const handleFlip = () => {
    setQuote(null);
    setTxError(null);
    setFromSymbol(toSymbol);
    setToSymbol(fromSymbol);
    setMode("spend");
  };

  const handleSelectStockPill = (symbol: string) => {
    setQuote(null);
    setTxError(null);
    if (fromSymbol === symbol) {
      setFromSymbol("USDG");
    }
    setToSymbol(symbol);
    setMode("spend");
  };

  const handleModeChange = (nextMode: "spend" | "shares") => {
    if (nextMode === mode) return;
    setQuote(null);
    setTxError(null);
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
    setQuote(null);
    setToSymbol(val);
    setShowCustomLookup(false);
    setCustomTokenInput("");
  };

  const handleFillBalancePct = (pct: number) => {
    if (fromBalanceRaw === null || mode === "shares") return;
    const portion = (fromBalanceRaw * BigInt(pct)) / 100n;
    const formatted = formatUnits(portion, activeFromDecimals);
    // Keep clean precision without trailing noise
    const num = Number(formatted);
    setAmount(num > 0 ? (num >= 1 ? num.toFixed(4) : num.toFixed(6)).replace(/\.?0+$/, "") : "0");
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

  // Note: atomic split routes require Route4663.sol; if running on SwapRouter02 fallback, pick best non-split live route
  const executableRoute = useMemo<RouteQuote | null>(() => {
    if (!quote) return null;
    if (configuredRouter) return quote.bestRoute;
    return (
      quote.routes.find(
        (r) =>
          r.status === "live" &&
          (r.venueType === "amm_v3_direct" || r.venueType === "amm_v3_multihop"),
      ) ?? null
    );
  }, [quote, configuredRouter]);

  // Compute exact swap bounds for the route that will actually execute
  const isExactOut = mode === "shares" && quote?.toToken.kind === "stock";
  const requiredInputRaw = useMemo(() => {
    if (!executableRoute || executableRoute.status !== "live") return 0n;
    const baseIn = BigInt(executableRoute.amountInRaw);
    if (isExactOut) {
      return (baseIn * BigInt(10_000 + slippageBps)) / 10_000n;
    }
    return baseIn;
  }, [executableRoute, isExactOut, slippageBps]);

  const minOutputRaw = useMemo(() => {
    if (!executableRoute || executableRoute.status !== "live") return 0n;
    const baseOut = BigInt(executableRoute.amountOutRaw);
    if (isExactOut) return baseOut;
    return (baseOut * BigInt(10_000 - slippageBps)) / 10_000n;
  }, [executableRoute, isExactOut, slippageBps]);

  const needsApproval =
    wallet.isConnected &&
    wallet.isCorrectChain &&
    requiredInputRaw > 0n &&
    fromAllowanceRaw !== null &&
    fromAllowanceRaw < requiredInputRaw;

  const insufficientBalance =
    wallet.isConnected &&
    wallet.isCorrectChain &&
    fromBalanceRaw !== null &&
    requiredInputRaw > 0n &&
    fromBalanceRaw < requiredInputRaw;

  const handleApprove = async () => {
    if (!wallet.address || !activeFromAddress || requiredInputRaw <= 0n) return;
    const provider = getInjectedProvider();
    if (!provider) return;

    setTxError(null);
    setTxPhase("approving");
    try {
      const walletClient = getBrowserWalletClient(provider);
      const publicClient = getBrowserPublicClient();
      const hash = await walletClient.writeContract({
        account: wallet.address,
        address: activeFromAddress,
        abi: ERC20_TRADE_ABI,
        functionName: "approve",
        args: [executionSpender, requiredInputRaw],
      });
      setTxPhase("confirming");
      await publicClient.waitForTransactionReceipt({ hash });
      await refreshBalances();
    } catch (err) {
      setTxError(humanizeWalletError(err));
    } finally {
      setTxPhase("idle");
    }
  };

  const executeSwapInternal = async () => {
    if (!wallet.address || !quote || !executableRoute) return;
    const provider = getInjectedProvider();
    if (!provider) return;

    setTxError(null);
    setConfirmedTxHash(null);
    setTxPhase("swapping");

    try {
      const walletClient = getBrowserWalletClient(provider);
      const publicClient = getBrowserPublicClient();
      const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMin * 60);
      const tag = toBytes32Tag(executableRoute.id);
      let hash: Hex;

      if (configuredRouter) {
        if (executableRoute.venueType === "amm_v3_split" && executableRoute.splitLegs) {
          const legs = executableRoute.splitLegs.map((leg) => ({
            fee: leg.fee ?? 0,
            path: (leg.pathHex ?? "0x") as Hex,
            amountIn: BigInt(leg.amountInRaw),
          }));
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: configuredRouter,
            abi: ROUTE4663_ABI,
            functionName: "swapSplitExactInput",
            args: [
              quote.fromToken.address,
              quote.toToken.address,
              legs,
              BigInt(executableRoute.amountInRaw),
              minOutputRaw,
              deadline,
              tag,
            ],
          });
        } else if (isExactOut && executableRoute.rawFee !== undefined) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: configuredRouter,
            abi: ROUTE4663_ABI,
            functionName: "swapExactOutputSingle",
            args: [
              quote.fromToken.address,
              quote.toToken.address,
              executableRoute.rawFee,
              BigInt(executableRoute.amountOutRaw),
              requiredInputRaw,
              deadline,
              tag,
            ],
          });
        } else if (executableRoute.venueType === "amm_v3_multihop" && executableRoute.encodedPathHex) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: configuredRouter,
            abi: ROUTE4663_ABI,
            functionName: "swapExactInputPath",
            args: [
              quote.fromToken.address,
              quote.toToken.address,
              executableRoute.encodedPathHex as Hex,
              BigInt(executableRoute.amountInRaw),
              minOutputRaw,
              deadline,
              tag,
            ],
          });
        } else if (executableRoute.rawFee !== undefined) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: configuredRouter,
            abi: ROUTE4663_ABI,
            functionName: "swapExactInputSingle",
            args: [
              quote.fromToken.address,
              quote.toToken.address,
              executableRoute.rawFee,
              BigInt(executableRoute.amountInRaw),
              minOutputRaw,
              deadline,
              tag,
            ],
          });
        } else {
          throw new Error("Selected route is not directly executable yet.");
        }
      } else {
        // Direct non-custodial execution via canonical Uniswap V3 SwapRouter02 (0% Route4663 fee)
        if (isExactOut && executableRoute.rawFee !== undefined) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: CONTRACTS.uniswapV3SwapRouter02,
            abi: SWAP_ROUTER_02_ABI,
            functionName: "exactOutputSingle",
            args: [
              {
                tokenIn: quote.fromToken.address,
                tokenOut: quote.toToken.address,
                fee: executableRoute.rawFee,
                recipient: wallet.address,
                amountOut: BigInt(executableRoute.amountOutRaw),
                amountInMaximum: requiredInputRaw,
                sqrtPriceLimitX96: 0n,
              },
            ],
          });
        } else if (executableRoute.venueType === "amm_v3_multihop" && executableRoute.encodedPathHex) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: CONTRACTS.uniswapV3SwapRouter02,
            abi: SWAP_ROUTER_02_ABI,
            functionName: "exactInput",
            args: [
              {
                path: executableRoute.encodedPathHex as Hex,
                recipient: wallet.address,
                amountIn: BigInt(executableRoute.amountInRaw),
                amountOutMinimum: minOutputRaw,
              },
            ],
          });
        } else if (executableRoute.rawFee !== undefined) {
          hash = await walletClient.writeContract({
            account: wallet.address,
            address: CONTRACTS.uniswapV3SwapRouter02,
            abi: SWAP_ROUTER_02_ABI,
            functionName: "exactInputSingle",
            args: [
              {
                tokenIn: quote.fromToken.address,
                tokenOut: quote.toToken.address,
                fee: executableRoute.rawFee,
                recipient: wallet.address,
                amountIn: BigInt(executableRoute.amountInRaw),
                amountOutMinimum: minOutputRaw,
                sqrtPriceLimitX96: 0n,
              },
            ],
          });
        } else {
          throw new Error("Selected route requires Route4663.sol deployment.");
        }
      }

      setTxPhase("confirming");
      await publicClient.waitForTransactionReceipt({ hash });

      setConfirmedTxHash(hash);
      setReceiptSnapshot(quote);
      setShowReceipt(true);

      const record: ExecutedTradeRecord = {
        txHash: hash,
        timestamp: new Date().toISOString(),
        fromSymbol: quote.fromToken.symbol,
        toSymbol: quote.toToken.symbol,
        amountInFormatted: executableRoute.amountInFormatted,
        amountOutFormatted: executableRoute.amountOutFormatted,
        uiSharesFormatted: executableRoute.uiSharesFormatted,
        routeLabel: executableRoute.label,
        executionTarget: executionLabel,
        savingsUsd: quote.savingsVsWorst.usdValue,
        effectiveUsdPerShare: executableRoute.effectiveUsdPerShare,
        parityDeltaBps: executableRoute.parityDeltaBps,
      };
      setRecentTrades((prev) => {
        const next = [record, ...prev].slice(0, 10);
        try {
          localStorage.setItem(TRADES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      await refreshBalances();
      await fetchQuote();
    } catch (err) {
      setTxError(humanizeWalletError(err));
    } finally {
      setTxPhase("idle");
    }
  };

  const handlePrimaryAction = () => {
    setTxError(null);
    if (!wallet.isConnected) {
      wallet.connect();
      return;
    }
    if (!wallet.isCorrectChain) {
      wallet.switchChain();
      return;
    }
    if (!eligibilityAck) {
      setShowEligibilityModal(true);
      return;
    }
    if (needsApproval) {
      handleApprove();
      return;
    }
    executeSwapInternal();
  };

  const confirmEligibility = () => {
    setEligibilityAck(true);
    try {
      localStorage.setItem(ELIGIBILITY_KEY, "1");
    } catch {
      // ignore
    }
    setShowEligibilityModal(false);
    if (needsApproval) {
      handleApprove();
    } else {
      executeSwapInternal();
    }
  };

  const isTxBusy = txPhase !== "idle";
  const fromBalanceFormatted =
    fromBalanceRaw !== null
      ? Number(formatUnits(fromBalanceRaw, activeFromDecimals)).toLocaleString("en-US", {
          maximumFractionDigits: 4,
        })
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
            Non-custodial router comparing Uniswap V3 pools, 2-hop WETH paths, atomic split-orders,
            and optional 0x RFQ — normalized with on-chain ERC-8056{" "}
            <code className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              uiMultiplier()
            </code>{" "}
            against Wall Street parity.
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
              <span>Trade Best Fill</span>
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
          {
            label: "Execution Target",
            value: executionLabel,
            sub: configuredRouter ? "Capped fee & splits live" : "Direct Uni V3 (0% fee)",
          },
          { label: "Pricing Standard", value: "ERC-8056", sub: "Live uiMultiplier() reads" },
          { label: "Routing Modes", value: "Single, 2-Hop, Split", sub: "Spend or Exact Shares" },
          { label: "Custody Model", value: "Non-Custodial", sub: "Zero resting balance" },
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
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Swap Ticket
                  </span>
                  <button
                    onClick={() => setShowSettings((v) => !v)}
                    title="Slippage & deadline settings"
                    className={`rounded-full border p-1 transition ${
                      showSettings
                        ? "border-ink bg-ink text-white"
                        : "border-border bg-surface text-muted hover:border-border-strong hover:text-ink"
                    }`}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                  </button>
                </div>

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

              {/* Slippage & Deadline Settings Panel */}
              {showSettings && (
                <div className="mb-4 space-y-3 rounded-2xl border border-border bg-surface-elevated p-3.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Max Slippage</span>
                    <div className="flex gap-1">
                      {SLIPPAGE_PRESETS.map((bps) => (
                        <button
                          key={bps}
                          onClick={() => setSlippageBps(bps)}
                          className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                            slippageBps === bps
                              ? "bg-ink text-white"
                              : "border border-border bg-surface text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {(bps / 100).toFixed(2)}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Tx Deadline</span>
                    <div className="flex gap-1">
                      {DEADLINE_PRESETS.map((m) => (
                        <button
                          key={m}
                          onClick={() => setDeadlineMin(m)}
                          className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                            deadlineMin === m
                              ? "bg-ink text-white"
                              : "border border-border bg-surface text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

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
                        setQuote(null);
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

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {mode === "spend" && fromTokenCfg?.kind === "stable" ? (
                    <div className="flex flex-wrap gap-1.5">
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
                  ) : (
                    <div />
                  )}

                  {fromBalanceFormatted !== null && (
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
                      <span>Bal: {fromBalanceFormatted}</span>
                      {mode === "spend" && (
                        <>
                          <button
                            onClick={() => handleFillBalancePct(50)}
                            className="rounded bg-surface px-1.5 py-0.5 font-semibold text-ink-secondary hover:text-ink"
                          >
                            50%
                          </button>
                          <button
                            onClick={() => handleFillBalancePct(100)}
                            className="rounded bg-surface px-1.5 py-0.5 font-semibold text-indigo-strong hover:underline"
                          >
                            MAX
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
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
                          setQuote(null);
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

                <div className="flex items-center justify-between">
                  <span className="text-muted">Router / Max Slippage</span>
                  <span className="tabular-nums font-medium text-ink-secondary">
                    {executionLabel} · {(slippageBps / 100).toFixed(2)}%
                  </span>
                </div>

                {ethBalanceRaw !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted">Gas balance (ETH)</span>
                    <span className="tabular-nums text-ink-secondary">
                      {Number(formatUnits(ethBalanceRaw, 18)).toFixed(5)} ETH
                    </span>
                  </div>
                )}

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

              {(error || wallet.walletError || txError) && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-signal/20 bg-rose-soft px-3.5 py-2.5 text-xs text-rose-signal">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{txError ?? wallet.walletError ?? error}</span>
                </div>
              )}

              {quote && !quote.rpcReachable && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-signal/20 bg-rose-soft px-3.5 py-2.5 text-xs text-rose-signal">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {quote.rpcError} No mock prices are shown — check ROBINHOOD_RPC_URL.
                  </span>
                </div>
              )}

              {/* Primary Execution CTA + Receipt Preview */}
              <div className="mt-5 space-y-2.5">
                <button
                  onClick={handlePrimaryAction}
                  disabled={
                    isTxBusy ||
                    (wallet.isConnected &&
                      wallet.isCorrectChain &&
                      (!executableRoute || insufficientBalance || loading))
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3.5 text-xs font-semibold text-white shadow-float transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isTxBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-signal" />
                      <span>
                        {txPhase === "approving"
                          ? `Approve ${quote?.fromToken.symbol ?? fromSymbol} in wallet…`
                          : txPhase === "swapping"
                            ? "Confirm swap in wallet…"
                            : "Waiting for Chain 4663 finality…"}
                      </span>
                    </>
                  ) : !wallet.isConnected ? (
                    <>
                      <Wallet className="h-4 w-4 text-emerald-signal" />
                      <span>Connect Wallet to Swap</span>
                    </>
                  ) : !wallet.isCorrectChain ? (
                    <span>Switch Network to Robinhood Chain (4663)</span>
                  ) : insufficientBalance ? (
                    <span>Insufficient {quote?.fromToken.symbol ?? fromSymbol} Balance</span>
                  ) : needsApproval ? (
                    <span>
                      Approve {quote?.fromToken.symbol ?? fromSymbol} for {executionLabel}
                    </span>
                  ) : executableRoute ? (
                    <span>
                      Swap via {executableRoute.label}
                    </span>
                  ) : (
                    <span>No live route available</span>
                  )}
                </button>

                <button
                  onClick={() => {
                    if (quote) {
                      setConfirmedTxHash(null);
                      setReceiptSnapshot(quote);
                      setShowReceipt(true);
                    }
                  }}
                  disabled={!best}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink-secondary transition hover:border-border-strong hover:bg-bento hover:text-ink disabled:opacity-40"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Preview Shareable Receipt</span>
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

          {/* Right: Crisp White Venue Comparison Matrix + Recent Swaps */}
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
              <div className="flex items-center justify-between border-b border-border px-6 py-4">
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                    All Live 4663 Venues &amp; Pools
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Includes direct tiers, 2-hop paths &amp; atomic splits · Zero mocked routes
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
                          Scanning Uniswap V3 pools, splits &amp; ERC-8056 multipliers on Chain 4663…
                        </td>
                      </tr>
                    )}

                    {quote?.routes.map((route) => {
                      const isBest = Boolean(route.isBest);
                      const isSplit = route.venueType === "amm_v3_split";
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
                                      {isSplit ? "SPLIT BEST" : "BEST"}
                                    </span>
                                  )}
                                  {isSplit && !configuredRouter && (
                                    <span className="rounded-full bg-indigo-soft px-2 py-0.5 font-mono text-[9px] font-semibold text-indigo-strong">
                                      NEEDS ROUTE4663.SOL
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

            {/* Recent Local Executed Swaps */}
            {recentTrades.length > 0 && (
              <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
                <div className="flex items-center justify-between border-b border-border px-6 py-3.5">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-ink">
                    <History className="h-3.5 w-3.5 text-emerald-strong" />
                    <span>Your Recent Swaps</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted">
                    Stored locally · Verified on Blockscout
                  </span>
                </div>
                <div className="divide-y divide-border/70">
                  {recentTrades.map((t) => (
                    <div
                      key={t.txHash}
                      className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs"
                    >
                      <div className="font-mono">
                        <span className="font-semibold text-ink">
                          {t.amountInFormatted} {t.fromSymbol}
                        </span>
                        <span className="mx-2 text-dim">→</span>
                        <span className="font-semibold text-emerald-dark">
                          {t.amountOutFormatted} {t.toSymbol}
                        </span>
                        <span className="ml-2 text-[10px] text-muted">{t.executionTarget}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        {t.savingsUsd && t.savingsUsd > 0 ? (
                          <span className="rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald-dark">
                            +${t.savingsUsd.toFixed(2)} saved
                          </span>
                        ) : null}
                        <a
                          href={`${ROBINHOOD_EXPLORER_URL}/tx/${t.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-strong hover:underline"
                        >
                          {t.txHash.slice(0, 8)}…
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive 4-Layer 3D Architecture Stack */}
      <section>
        <VenueStack3D />
      </section>

      {/* Eligibility Confirmation Modal (shown once before first swap) */}
      {showEligibilityModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => setShowEligibilityModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-ink">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-soft text-amber-signal">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold">Eligibility &amp; Risk Notice</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
              Robinhood Stock Tokens are tokenized real-world assets issued by Robinhood Assets
              (Jersey) Limited and are <strong>not available</strong> to persons in the United
              States, United Kingdom, Canada, Switzerland, or other restricted jurisdictions.
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
              Swaps execute directly from your wallet on Chain 4663 via{" "}
              <strong className="font-mono text-ink">{executionLabel}</strong> (non-custodial).
              Always verify prices, slippage, and smart contract addresses before confirming.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setShowEligibilityModal(false)}
                className="flex-1 rounded-full border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-bento"
              >
                Cancel
              </button>
              <button
                onClick={confirmEligibility}
                className="flex-1 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                I Confirm &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {showReceipt && receiptSnapshot && (
        <ReceiptModal
          quote={receiptSnapshot}
          txHash={confirmedTxHash}
          executionTarget={confirmedTxHash ? executionLabel : null}
          onClose={() => setShowReceipt(false)}
        />
      )}
    </div>
  );
}
