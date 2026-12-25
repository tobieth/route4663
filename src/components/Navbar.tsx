"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Activity, ArrowLeftRight, Bot, Coins, Radar, X } from "lucide-react";
import type { HealthResponse } from "@/lib/types";
import { Route4663CubeLogo } from "./Vectors3D";

const NAV_ITEMS = [
  { href: "/", label: "Router", icon: ArrowLeftRight },
  { href: "/scanner", label: "Scanner", icon: Radar },
  { href: "/mcp", label: "MCP", icon: Bot },
  { href: "/fees", label: "Fees", icon: Coins },
];

export function Navbar() {
  const pathname = usePathname();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [showNotice, setShowNotice] = useState(true);

  useEffect(() => {
    let active = true;
    let currentController: AbortController | null = null;
    const load = async () => {
      currentController?.abort();
      const controller = new AbortController();
      currentController = controller;
      try {
        const res = await fetch("/api/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as HealthResponse;
        if (active && !controller.signal.aborted) setHealth(data);
      } catch {
        // leave previous state on abort/offline
      }
    };
    load();
    const id = setInterval(load, 20_000);
    return () => {
      active = false;
      currentController?.abort();
      clearInterval(id);
    };
  }, []);

  return (
    <>
      {showNotice && (
        <div className="bg-ink text-white">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-1.5 text-[11px] sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-signal" />
              <span className="text-slate-200">
                <strong className="font-semibold text-white">Phase 1 Read-Only:</strong> Zero wallet
                custody. Tokenized stocks are restricted in the US, UK, Canada &amp; Switzerland.
              </span>
            </div>
            <button
              onClick={() => setShowNotice(false)}
              className="rounded p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Dismiss notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-border/90 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-[64px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/" className="group flex items-center gap-2.5">
              <Route4663CubeLogo className="h-7 w-7 transition-transform duration-300 group-hover:scale-105" />
              <div className="flex items-baseline gap-1.5">
                <span className="text-[15px] font-bold tracking-tight text-ink">
                  Route<span className="text-emerald-strong">4663</span>
                </span>
                <span className="hidden rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-muted sm:inline">
                  StockDex
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-pill sm:flex">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-ink text-white shadow-sm"
                        : "text-ink-secondary hover:bg-bento hover:text-ink"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className="hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 font-mono text-[11px] shadow-pill md:flex"
              title={health?.error ?? `Connected to ${health?.rpcUrl ?? "Robinhood Chain"}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.rpcReachable
                    ? "bg-emerald-signal shadow-[0_0_0_3px_rgba(16,185,129,0.2)]"
                    : health === null
                      ? "animate-pulse bg-dim"
                      : "bg-rose-signal"
                }`}
              />
              <Activity className="h-3 w-3 text-muted" />
              {health?.rpcReachable && health.blockNumber ? (
                <span className="tabular-nums text-ink">
                  4663 · #{Number(health.blockNumber).toLocaleString("en-US")}
                  {health.latencyMs !== null && (
                    <span className="ml-1.5 text-dim">{health.latencyMs}ms</span>
                  )}
                </span>
              ) : health === null ? (
                <span className="text-muted">Syncing 4663…</span>
              ) : (
                <span className="text-rose-signal">RPC offline</span>
              )}
            </div>

            <Link
              href="/scanner"
              className="rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-pill transition hover:bg-slate-800"
            >
              Live Scanner
            </Link>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-border/70 px-4 py-2 sm:hidden">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
                  active ? "bg-ink text-white" : "bg-surface text-ink-secondary border border-border"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            );
          })}
        </div>
      </header>
    </>
  );
}
