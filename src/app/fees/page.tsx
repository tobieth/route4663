import { CheckCircle2, Coins, Lock, ShieldCheck } from "lucide-react";
import { CONTRACTS, ROBINHOOD_CHAIN_ID, ROBINHOOD_EXPLORER_URL } from "@/lib/constants";
import { VenueStack3D } from "@/components/Vectors3D";

export default function FeesPage() {
  return (
    <div className="space-y-8 pt-2">
      <div>
        <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted shadow-pill">
          Transparency Ledger
        </span>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Public Fee &amp; <span className="r4663-hl">Proof Ledger.</span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
          Route4663 is built to earn sustainable fees only when it delivers verifiable savings.
          Phase 1 is strictly read-only — zero router fees collected yet.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            Current Phase
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-emerald-dark">
            Phase 1 · Read-Only
          </div>
          <div className="mt-1 text-xs text-muted">No wallet approval or swap custody</div>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            Router Fees Collected
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-ink">
            $0.00
          </div>
          <div className="mt-1 text-xs text-muted">
            Activates when Route4663.sol deploys in Phase 2
          </div>
        </div>
        <div className="rounded-3xl border border-ink bg-ink p-6 text-white shadow-float">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Planned Hard Fee Cap
          </div>
          <div className="mt-2 font-mono text-xl font-bold tabular-nums text-emerald-signal">
            0.15% (15 bps)
          </div>
          <div className="mt-1 text-xs text-slate-300">Immutable MAX_FEE_BPS contract guard</div>
        </div>
      </div>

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
              <span>Small transparent fee (5–15 bps) or positive-slippage split only when outperforming benchmark venues.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-strong" />
              <span>Zero idle balance: exact-in pulls via Permit2 / safeTransferFrom and sweeps 100% of output back in the same tx.</span>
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
              <span>Public ledger on this page will stream every router fee sweep, creator fee claim, and buyback/burn transaction hash.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Interactive 3D Architecture Stack */}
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
