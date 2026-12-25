"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Coins, ExternalLink, Lock, RefreshCw, ShieldCheck, Terminal } from "lucide-react";
import { CONTRACTS, ROBINHOOD_CHAIN_ID, ROBINHOOD_EXPLORER_URL } from "@/lib/constants";
import type { FeesResponse } from "@/lib/types";
import { VenueStack3D } from "@/components/Vectors3D";

export default function FeesPage() {
  const [data, setData] = useState<FeesResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fees", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as FeesResponse);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const deployed = Boolean(data?.routerDeployed && data.routerAddress);

  return (
    <div className="space-y-8 pt-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted shadow-pill">
            On-Chain Transparency Ledger
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink">
            Public Fee &amp; <span className="r4663-hl">Proof Ledger.</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
            Reads live swaps, volume, and collected fees straight from{" "}
            <code className="rounded bg-bento px-1.5 py-0.5 font-mono text-xs text-ink">
              Route4663.sol
            </code>{" "}
            on Robinhood Chain (Chain ID {ROBINHOOD_CHAIN_ID}).
          </p>
        </div>

        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-surface px-4 py-2 font-mono text-xs font-medium text-ink shadow-pill hover:bg-bento disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-emerald-strong" : ""}`} />
          Refresh Ledger
        </button>
      </div>

      {/* Live KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            Execution Mode
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-emerald-dark">
            {deployed ? "Route4663.sol Live" : "SwapRouter02 Direct"}
          </div>
          <div className="mt-1 text-xs text-muted">
            {deployed
              ? `Fee: ${((data?.feeBps ?? 0) / 100).toFixed(2)}%${data?.paused ? " · PAUSED" : ""}`
              : "0% router fee until Route4663.sol is deployed"}
          </div>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            Total On-Chain Swaps
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-ink">
            {data ? Number(data.totalSwaps).toLocaleString("en-US") : "—"}
          </div>
          <div className="mt-1 text-xs text-muted">
            {deployed ? "Counted by Route4663.totalSwaps()" : "Activates once deployed"}
          </div>
        </div>
        <div className="rounded-3xl border border-ink bg-ink p-6 text-white shadow-float">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Immutable Hard Fee Cap
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-emerald-signal">
            0.15% ({data?.maxFeeBps ?? 15} bps)
          </div>
          <div className="mt-1 text-xs text-slate-300">Enforced by MAX_FEE_BPS constant</div>
        </div>
      </div>

      {/* Live Token Fee & Volume Table */}
      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated px-6 py-4">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
            Fees &amp; Volume by Token
          </div>
          {deployed && data?.routerAddress && (
            <a
              href={`${ROBINHOOD_EXPLORER_URL}/address/${data.routerAddress}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-medium text-indigo-strong hover:underline"
            >
              {data.routerAddress.slice(0, 8)}…{data.routerAddress.slice(-6)}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-canvas font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-6 py-3">Token</th>
                <th className="px-4 py-3 text-right">Volume Routed</th>
                <th className="px-6 py-3 text-right">Fees Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80 font-mono">
              {data?.tokenStats.map((stat) => (
                <tr key={stat.address} className="hover:bg-bento/50">
                  <td className="px-6 py-3 font-semibold text-ink">{stat.symbol}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                    {stat.volumeInFormatted} {stat.symbol}
                  </td>
                  <td className="px-6 py-3 text-right font-semibold tabular-nums text-emerald-dark">
                    {stat.feesFormatted} {stat.symbol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deploy Checklist when Route4663.sol isn't configured yet */}
      {!deployed && (
        <div className="rounded-3xl border border-indigo-signal/25 bg-indigo-soft/40 p-6">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-indigo-strong">
            <Terminal className="h-4 w-4" />
            <span>Activate Router Fee Collection (1-Step Deploy)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            Users can already swap non-custodially via Uniswap V3 <code className="font-mono text-ink">SwapRouter02</code> right now.
            When you&apos;re ready to enable atomic split-orders and earn up to 0.15% router fees, deploy{" "}
            <code className="font-mono text-ink">contracts/src/Route4663.sol</code> and set{" "}
            <code className="font-mono text-ink">NEXT_PUBLIC_ROUTE4663_ROUTER</code>:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-ink p-4 font-mono text-[11px] text-emerald-soft">
{`cd contracts
forge script script/Deploy.s.sol:DeployRoute4663 \\
  --rpc-url robinhood --private-key $DEPLOYER_PK --broadcast --verify`}
          </pre>
        </div>
      )}

      {/* Dual Revenue Flywheel */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-emerald-dark">
            <Coins className="h-4 w-4 text-emerald-strong" />
            <span>Revenue Layer 1 · Execution Fees</span>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-ink-secondary">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-strong" />
              <span>Capped at 15 bps (0.15%) directly in Route4663.sol — default 10 bps (0.10%).</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-strong" />
              <span>Zero idle balance: exact-in pulls and sweeps 100% of output back in the same tx.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-indigo-strong">
            <ShieldCheck className="h-4 w-4" />
            <span>Revenue Layer 2 · Creator Fees &amp; Buyback Proof</span>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-ink-secondary">
            <li className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-strong" />
              <span>Once live routed volume is proven, launch a creator-fee token on a Chain 4663 launchpad (e.g., Pons, hood.fun, Flap).</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-strong" />
              <span>Link the treasury fee recipient here so every swap fee and buyback tx is publicly auditable.</span>
            </li>
          </ul>
        </div>
      </div>

      <VenueStack3D />

      {/* Verified Infrastructure Registry */}
      <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
        <div className="border-b border-border bg-surface-elevated px-6 py-4 font-mono text-xs font-bold uppercase tracking-wider text-ink">
          Integrated Robinhood Chain Contracts (Chain ID {ROBINHOOD_CHAIN_ID})
        </div>
        <div className="divide-y divide-border/80 font-mono text-xs">
          {Object.entries(CONTRACTS).map(([key, addr]) => (
            <div
              key={key}
              className="flex flex-col justify-between gap-1 px-6 py-3.5 sm:flex-row sm:items-center"
            >
              <span className="text-ink-secondary">{key}</span>
              <a
                href={`${ROBINHOOD_EXPLORER_URL}/address/${addr}`}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-indigo-strong hover:underline"
              >
                {addr}
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
