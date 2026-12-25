import type { MarketPrice, MarketSession } from "./types";

interface CacheEntry {
  data: MarketPrice;
  ts: number;
}

const marketCache = new Map<string, CacheEntry>();
const MARKET_CACHE_MS = 15_000;

interface YahooChartMeta {
  currency?: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  postMarketPrice?: number;
  preMarketPrice?: number;
  regularMarketTime?: number;
  currentTradingPeriod?: {
    pre?: { start?: number; end?: number };
    regular?: { start?: number; end?: number };
    post?: { start?: number; end?: number };
  };
}

function detectSession(meta: YahooChartMeta): {
  session: MarketSession;
  price: number;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const periods = meta.currentTradingPeriod;
  const regular = meta.regularMarketPrice ?? 0;

  if (
    periods?.regular?.start &&
    periods?.regular?.end &&
    nowSec >= periods.regular.start &&
    nowSec <= periods.regular.end
  ) {
    return { session: "REGULAR", price: regular };
  }

  if (
    periods?.pre?.start &&
    periods?.pre?.end &&
    nowSec >= periods.pre.start &&
    nowSec <= periods.pre.end &&
    meta.preMarketPrice
  ) {
    return { session: "PRE", price: meta.preMarketPrice };
  }

  if (
    periods?.post?.start &&
    periods?.post?.end &&
    nowSec >= periods.post.start &&
    nowSec <= periods.post.end &&
    meta.postMarketPrice
  ) {
    return { session: "POST", price: meta.postMarketPrice };
  }

  if (meta.postMarketPrice && meta.postMarketPrice > 0) {
    return { session: "CLOSED", price: meta.postMarketPrice };
  }

  return { session: regular > 0 ? "CLOSED" : "UNKNOWN", price: regular };
}

export async function fetchMarketPrice(
  ticker: string,
): Promise<MarketPrice | null> {
  const key = ticker.toUpperCase();
  const cached = marketCache.get(key);
  if (cached && Date.now() - cached.ts < MARKET_CACHE_MS) {
    return cached.data;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(key)}?interval=1m&range=1d&includePrePost=true`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 Route4663/0.1",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      chart?: { result?: Array<{ meta?: YahooChartMeta }> };
    };
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta || !meta.regularMarketPrice) return null;

    const { session, price } = detectSession(meta);
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? null;
    const changePct =
      prevClose && prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : null;

    const data: MarketPrice = {
      ticker: key,
      price,
      regularPrice: meta.regularMarketPrice ?? null,
      previousClose: prevClose,
      session,
      changePct,
      currency: meta.currency ?? "USD",
      updatedAt: new Date().toISOString(),
      source: "yahoo_finance",
    };

    marketCache.set(key, { data, ts: Date.now() });
    return data;
  } catch {
    return null;
  }
}
