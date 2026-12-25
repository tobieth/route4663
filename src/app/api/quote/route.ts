import { NextRequest, NextResponse } from "next/server";
import { getLiveTokenInfo, resolveTokenConfig } from "@/lib/chain";
import { getBestFillQuote } from "@/lib/quotes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const fromParam = sp.get("from")?.trim() || "USDG";
  const toParam = sp.get("to")?.trim() || "NVDA";
  const amount = sp.get("amount")?.trim() || "500";
  const modeParam = sp.get("mode")?.trim().toLowerCase();
  const mode: "spend" | "shares" = modeParam === "shares" ? "shares" : "spend";

  if (fromParam.toLowerCase() === toParam.toLowerCase()) {
    return NextResponse.json(
      { error: "Input and output tokens must be different" },
      { status: 400 },
    );
  }

  const parsed = Number(amount);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) {
    return NextResponse.json(
      { error: "Amount must be a positive number" },
      { status: 400 },
    );
  }

  const [fromCfg, toCfg] = await Promise.all([
    resolveTokenConfig(fromParam),
    resolveTokenConfig(toParam),
  ]);

  if (!fromCfg) {
    return NextResponse.json(
      { error: `Unknown or invalid input token: ${fromParam}` },
      { status: 404 },
    );
  }
  if (!toCfg) {
    return NextResponse.json(
      { error: `Unknown or invalid output token: ${toParam}` },
      { status: 404 },
    );
  }

  const [fromToken, toToken] = await Promise.all([
    getLiveTokenInfo(fromCfg),
    getLiveTokenInfo(toCfg),
  ]);

  const quote = await getBestFillQuote({
    fromToken,
    toToken,
    amount,
    mode,
  });

  return NextResponse.json(quote);
}
