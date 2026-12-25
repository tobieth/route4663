"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, ExternalLink, LogOut, Wallet } from "lucide-react";
import { ROBINHOOD_EXPLORER_URL } from "@/lib/constants";
import { formatShortAddress } from "@/lib/wallet";
import { useWallet } from "./WalletContext";

export function WalletButton() {
  const {
    address,
    isConnected,
    isCorrectChain,
    connecting,
    connect,
    disconnect,
    switchChain,
  } = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isConnected || !address) {
    return (
      <button
        onClick={connect}
        disabled={connecting}
        className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-pill transition hover:bg-slate-800 disabled:opacity-60"
      >
        <Wallet className="h-3.5 w-3.5 text-emerald-signal" />
        <span>{connecting ? "Connecting…" : "Connect Wallet"}</span>
      </button>
    );
  }

  if (!isCorrectChain) {
    return (
      <button
        onClick={switchChain}
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3.5 py-2 text-xs font-semibold text-amber-signal ring-1 ring-amber-signal/30 transition hover:brightness-95"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Switch to 4663</span>
      </button>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3.5 py-2 font-mono text-xs font-semibold text-ink shadow-pill transition hover:border-ink"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-signal" />
        <span>{formatShortAddress(address)}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface p-2 shadow-float">
            <div className="border-b border-border px-3 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Connected · Chain 4663
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-ink">
                {formatShortAddress(address)}
              </div>
            </div>
            <button
              onClick={handleCopy}
              className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-ink hover:bg-bento"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-strong" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted" />
              )}
              <span>{copied ? "Copied!" : "Copy Address"}</span>
            </button>
            <a
              href={`${ROBINHOOD_EXPLORER_URL}/address/${address}`}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-bento"
              onClick={() => setOpen(false)}
            >
              <ExternalLink className="h-3.5 w-3.5 text-muted" />
              <span>View on Blockscout</span>
            </a>
            <button
              onClick={() => {
                disconnect();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-signal hover:bg-rose-soft"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
