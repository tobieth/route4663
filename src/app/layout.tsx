import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { WalletProvider } from "@/components/WalletContext";

export const metadata: Metadata = {
  title: "Route4663 — StockDex | Best-Fill Router for Robinhood Chain",
  description:
    "ERC-8056-aware non-custodial best-fill router and Wall Street parity desk for tokenized stocks on Robinhood Chain (Chain ID 4663).",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <WalletProvider>
          <Navbar />
          <main className="mx-auto max-w-[1280px] px-4 pb-24 pt-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="border-t border-border bg-surface">
            <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-mono font-semibold text-ink">ROUTE4663 · STOCKDEX</span>
                <span>Non-Custodial Best-Fill Router</span>
                <span className="font-mono text-dim">Chain ID 4663</span>
              </div>
              <div>
                Not financial advice. Stock tokens carry issuer &amp; regional restrictions.
              </div>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
