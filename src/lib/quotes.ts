import {
  encodePacked,
  formatUnits,
  parseUnits,
  zeroAddress,
  type Address,
} from "viem";
import {
  BASE_TOKENS,
  CONTRACTS,
  ROBINHOOD_CHAIN_ID,
  UNISWAP_V3_FACTORY_ABI,
  UNISWAP_V3_FEE_TIERS,
  UNISWAP_V3_QUOTER_V2_ABI,
  VERIFIED_STOCK_TOKENS,
} from "./constants";
import {
  getLiveTokenInfo,
  getPublicClient,
  rawToUiShares,
  uiSharesToRawUnits,
} from "./chain";
import { fetchMarketPrice } from "./market";
import type {
  LiveTokenInfo,
  MarketPrice,
  QuoteResponse,
  RouteQuote,
  ScannerResponse,
  ScannerRow,
} from "./types";

const QUOTE_TTL_SECONDS = 20;

function formatAmount(value: number, maxDecimals = 6): string {
  if (!Number.isFinite(value)) return "0";
  if (value === 0) return "0";
  if (value >= 1000) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (value >= 1) return value.toLocaleString("en-US", { maximumFractionDigits: Math.min(4, maxDecimals) });
  return value.toLocaleString("en-US", { maximumFractionDigits: maxDecimals });
}

function estimateGasUsd(gasEstimate: bigint | null, ethUsd: number | null): number | null {
  if (!gasEstimate || !ethUsd) return null;
  // Conservative L2 gas price estimate (0.01 gwei typical on Arbitrum Orbit)
  const gasGwei = 0.01;
  const ethCost = (Number(gasEstimate) * gasGwei) / 1e9;
  return ethCost * ethUsd;
}

function computeUsdPerShare(
  fromToken: LiveTokenInfo,
  toToken: LiveTokenInfo,
  amountInRaw: bigint,
  amountOutRaw: bigint,
  ethUsd: number | null,
): {
  uiShares: number | null;
  usdPerShare: number | null;
  isBuyingStock: boolean;
} {
  const fromAmt = Number(formatUnits(amountInRaw, fromToken.decimals));
  const toAmt = Number(formatUnits(amountOutRaw, toToken.decimals));

  if (toToken.kind === "stock") {
    const uiShares = rawToUiShares(amountOutRaw, toToken.decimals, toToken.uiMultiplierRaw);
    if (uiShares <= 0) return { uiShares: null, usdPerShare: null, isBuyingStock: true };

    if (fromToken.kind === "stable") {
      return { uiShares, usdPerShare: fromAmt / uiShares, isBuyingStock: true };
    }
    if (fromToken.kind === "native_wrapped" && ethUsd) {
      return { uiShares, usdPerShare: (fromAmt * ethUsd) / uiShares, isBuyingStock: true };
    }
    return { uiShares, usdPerShare: null, isBuyingStock: true };
  }

  if (fromToken.kind === "stock") {
    const uiShares = rawToUiShares(amountInRaw, fromToken.decimals, fromToken.uiMultiplierRaw);
    if (uiShares <= 0) return { uiShares: null, usdPerShare: null, isBuyingStock: false };

    if (toToken.kind === "stable") {
      return { uiShares, usdPerShare: toAmt / uiShares, isBuyingStock: false };
    }
    if (toToken.kind === "native_wrapped" && ethUsd) {
      return { uiShares, usdPerShare: (toAmt * ethUsd) / uiShares, isBuyingStock: false };
    }
    return { uiShares, usdPerShare: null, isBuyingStock: false };
  }

  return { uiShares: null, usdPerShare: null, isBuyingStock: false };
}

function computeParityDeltaBps(
  usdPerShare: number | null,
  market: MarketPrice | null,
): number | null {
  if (!usdPerShare || !market || market.price <= 0) return null;
  return Math.round(((usdPerShare - market.price) / market.price) * 10_000);
}

async function quoteUniswapV3Direct(
  fromToken: LiveTokenInfo,
  toToken: LiveTokenInfo,
  amountInRaw: bigint | null,
  exactOutRaw: bigint | null,
  stockMarket: MarketPrice | null,
  ethUsd: number | null,
): Promise<RouteQuote[]> {
  const client = getPublicClient();

  const poolResults = await Promise.all(
    UNISWAP_V3_FEE_TIERS.map(async (fee) => {
      try {
        const pool = (await client.readContract({
          address: CONTRACTS.uniswapV3Factory,
          abi: UNISWAP_V3_FACTORY_ABI,
          functionName: "getPool",
          args: [fromToken.address, toToken.address, fee],
        })) as Address;
        return { fee, pool };
      } catch {
        return { fee, pool: zeroAddress as Address };
      }
    }),
  );

  const quotePromises = poolResults.map(async ({ fee, pool }): Promise<RouteQuote> => {
    const feePct = (fee / 10_000).toFixed(2).replace(/\.00$/, "");
    const id = `uni-v3-direct-${fee}`;
    const label = `Uniswap V3 (${feePct}%)`;

    if (!pool || pool.toLowerCase() === zeroAddress) {
      return {
        id,
        venue: "Uniswap V3",
        venueType: "amm_v3_direct",
        label,
        pathLabels: [fromToken.symbol, toToken.symbol],
        rawFee: fee,
        feeTierBps: fee / 100,
        status: "no_pool",
        statusReason: "Pool not deployed for this fee tier",
        amountInRaw: "0",
        amountOutRaw: "0",
        amountInFormatted: "0",
        amountOutFormatted: "0",
      };
    }

    try {
      if (exactOutRaw !== null) {
        const { result } = await client.simulateContract({
          address: CONTRACTS.uniswapV3QuoterV2,
          abi: UNISWAP_V3_QUOTER_V2_ABI,
          functionName: "quoteExactOutputSingle",
          args: [
            {
              tokenIn: fromToken.address,
              tokenOut: toToken.address,
              amount: exactOutRaw,
              fee,
              sqrtPriceLimitX96: 0n,
            },
          ],
        });
        const [amountIn, , ticksCrossed, gasEstimate] = result;
        const { uiShares, usdPerShare } = computeUsdPerShare(
          fromToken,
          toToken,
          amountIn,
          exactOutRaw,
          ethUsd,
        );
        return {
          id,
          venue: "Uniswap V3",
          venueType: "amm_v3_direct",
          label,
          pathLabels: [fromToken.symbol, toToken.symbol],
          rawFee: fee,
          feeTierBps: fee / 100,
          poolAddress: pool,
          status: "live",
          amountInRaw: amountIn.toString(),
          amountOutRaw: exactOutRaw.toString(),
          amountInFormatted: formatAmount(Number(formatUnits(amountIn, fromToken.decimals))),
          amountOutFormatted: formatAmount(Number(formatUnits(exactOutRaw, toToken.decimals))),
          uiSharesFormatted: uiShares !== null ? formatAmount(uiShares, 4) : undefined,
          effectiveUsdPerShare: usdPerShare,
          parityDeltaBps: computeParityDeltaBps(usdPerShare, stockMarket),
          gasEstimate: gasEstimate.toString(),
          gasCostUsd: estimateGasUsd(gasEstimate, ethUsd),
          ticksCrossed: Number(ticksCrossed),
        };
      }

      if (amountInRaw === null || amountInRaw <= 0n) {
        throw new Error("Invalid input amount");
      }

      const { result } = await client.simulateContract({
        address: CONTRACTS.uniswapV3QuoterV2,
        abi: UNISWAP_V3_QUOTER_V2_ABI,
        functionName: "quoteExactInputSingle",
        args: [
          {
            tokenIn: fromToken.address,
            tokenOut: toToken.address,
            amountIn: amountInRaw,
            fee,
            sqrtPriceLimitX96: 0n,
          },
        ],
      });
      const [amountOut, , ticksCrossed, gasEstimate] = result;
      const { uiShares, usdPerShare } = computeUsdPerShare(
        fromToken,
        toToken,
        amountInRaw,
        amountOut,
        ethUsd,
      );

      return {
        id,
        venue: "Uniswap V3",
        venueType: "amm_v3_direct",
        label,
        pathLabels: [fromToken.symbol, toToken.symbol],
        rawFee: fee,
        feeTierBps: fee / 100,
        poolAddress: pool,
        status: "live",
        amountInRaw: amountInRaw.toString(),
        amountOutRaw: amountOut.toString(),
        amountInFormatted: formatAmount(Number(formatUnits(amountInRaw, fromToken.decimals))),
        amountOutFormatted: formatAmount(Number(formatUnits(amountOut, toToken.decimals))),
        uiSharesFormatted: uiShares !== null ? formatAmount(uiShares, 4) : undefined,
        effectiveUsdPerShare: usdPerShare,
        parityDeltaBps: computeParityDeltaBps(usdPerShare, stockMarket),
        gasEstimate: gasEstimate.toString(),
        gasCostUsd: estimateGasUsd(gasEstimate, ethUsd),
        ticksCrossed: Number(ticksCrossed),
      };
    } catch (err) {
      return {
        id,
        venue: "Uniswap V3",
        venueType: "amm_v3_direct",
        label,
        pathLabels: [fromToken.symbol, toToken.symbol],
        rawFee: fee,
        feeTierBps: fee / 100,
        poolAddress: pool,
        status: "error",
        statusReason:
          err instanceof Error && err.message.includes("revert")
            ? "Insufficient pool liquidity for trade size"
            : "Quote simulation failed",
        amountInRaw: "0",
        amountOutRaw: "0",
        amountInFormatted: "0",
        amountOutFormatted: "0",
      };
    }
  });

  return Promise.all(quotePromises);
}

/** Real on-chain split-order optimizer across the top 2 direct Uniswap V3 pools */
async function quoteUniswapV3Split(
  fromToken: LiveTokenInfo,
  toToken: LiveTokenInfo,
  amountInRaw: bigint,
  directRoutes: RouteQuote[],
  stockMarket: MarketPrice | null,
  ethUsd: number | null,
): Promise<RouteQuote | null> {
  const liveDirect = directRoutes
    .filter((r) => r.status === "live" && r.rawFee !== undefined)
    .sort((a, b) => {
      const diff = BigInt(b.amountOutRaw) - BigInt(a.amountOutRaw);
      return diff < 0n ? -1 : diff > 0n ? 1 : 0;
    });

  if (liveDirect.length < 2) return null;

  const top1 = liveDirect[0];
  const top2 = liveDirect[1];
  const bestSingleOut = BigInt(top1.amountOutRaw);
  const client = getPublicClient();

  const ratios: Array<[number, number]> = [
    [70, 30],
    [60, 40],
    [50, 50],
  ];

  let winningSplit: RouteQuote | null = null;
  let winningOut = bestSingleOut;

  await Promise.all(
    ratios.map(async ([p1, p2]) => {
      try {
        const amt1 = (amountInRaw * BigInt(p1)) / 100n;
        const amt2 = amountInRaw - amt1;
        if (amt1 <= 0n || amt2 <= 0n) return;

        const [q1, q2] = await Promise.all([
          client.simulateContract({
            address: CONTRACTS.uniswapV3QuoterV2,
            abi: UNISWAP_V3_QUOTER_V2_ABI,
            functionName: "quoteExactInputSingle",
            args: [
              {
                tokenIn: fromToken.address,
                tokenOut: toToken.address,
                amountIn: amt1,
                fee: top1.rawFee!,
                sqrtPriceLimitX96: 0n,
              },
            ],
          }),
          client.simulateContract({
            address: CONTRACTS.uniswapV3QuoterV2,
            abi: UNISWAP_V3_QUOTER_V2_ABI,
            functionName: "quoteExactInputSingle",
            args: [
              {
                tokenIn: fromToken.address,
                tokenOut: toToken.address,
                amountIn: amt2,
                fee: top2.rawFee!,
                sqrtPriceLimitX96: 0n,
              },
            ],
          }),
        ]);

        const totalOut = q1.result[0] + q2.result[0];
        if (totalOut > winningOut) {
          winningOut = totalOut;
          const totalGas = q1.result[3] + q2.result[3];
          const f1 = (top1.rawFee! / 10_000).toFixed(2).replace(/\.00$/, "");
          const f2 = (top2.rawFee! / 10_000).toFixed(2).replace(/\.00$/, "");
          const { uiShares, usdPerShare } = computeUsdPerShare(
            fromToken,
            toToken,
            amountInRaw,
            totalOut,
            ethUsd,
          );
          winningSplit = {
            id: `uni-v3-split-${p1}-${p2}`,
            venue: "Route4663 Split",
            venueType: "amm_v3_split",
            label: `Split ${p1}/${p2} (${f1}% + ${f2}%)`,
            pathLabels: [fromToken.symbol, `${p1}%/${p2}%`, toToken.symbol],
            splitLegs: [
              {
                label: `Uni V3 (${f1}%)`,
                fee: top1.rawFee,
                amountInRaw: amt1.toString(),
                amountOutRaw: q1.result[0].toString(),
                sharePct: p1,
              },
              {
                label: `Uni V3 (${f2}%)`,
                fee: top2.rawFee,
                amountInRaw: amt2.toString(),
                amountOutRaw: q2.result[0].toString(),
                sharePct: p2,
              },
            ],
            status: "live",
            statusReason: "Atomic multi-pool split via Route4663.sol beats every single pool",
            amountInRaw: amountInRaw.toString(),
            amountOutRaw: totalOut.toString(),
            amountInFormatted: formatAmount(Number(formatUnits(amountInRaw, fromToken.decimals))),
            amountOutFormatted: formatAmount(Number(formatUnits(totalOut, toToken.decimals))),
            uiSharesFormatted: uiShares !== null ? formatAmount(uiShares, 4) : undefined,
            effectiveUsdPerShare: usdPerShare,
            parityDeltaBps: computeParityDeltaBps(usdPerShare, stockMarket),
            gasEstimate: totalGas.toString(),
            gasCostUsd: estimateGasUsd(totalGas, ethUsd),
          };
        }
      } catch {
        // ignore failing split probes
      }
    }),
  );

  return winningSplit;
}

async function quoteUniswapV3ViaIntermediate(
  fromToken: LiveTokenInfo,
  toToken: LiveTokenInfo,
  amountInRaw: bigint,
  stockMarket: MarketPrice | null,
  ethUsd: number | null,
): Promise<RouteQuote[]> {
  const intermediates = [BASE_TOKENS.WETH, BASE_TOKENS.USDG].filter(
    (mid) =>
      mid.address.toLowerCase() !== fromToken.address.toLowerCase() &&
      mid.address.toLowerCase() !== toToken.address.toLowerCase(),
  );

  const client = getPublicClient();
  const candidates: Array<{ mid: typeof BASE_TOKENS.WETH; fee1: number; fee2: number }> = [];

  for (const mid of intermediates) {
    const commonFees = [500, 3000];
    for (const fee1 of commonFees) {
      for (const fee2 of commonFees) {
        candidates.push({ mid, fee1, fee2 });
      }
    }
  }

  const results = await Promise.all(
    candidates.map(async ({ mid, fee1, fee2 }): Promise<RouteQuote | null> => {
      try {
        const [p1, p2] = await Promise.all([
          client.readContract({
            address: CONTRACTS.uniswapV3Factory,
            abi: UNISWAP_V3_FACTORY_ABI,
            functionName: "getPool",
            args: [fromToken.address, mid.address, fee1],
          }) as Promise<Address>,
          client.readContract({
            address: CONTRACTS.uniswapV3Factory,
            abi: UNISWAP_V3_FACTORY_ABI,
            functionName: "getPool",
            args: [mid.address, toToken.address, fee2],
          }) as Promise<Address>,
        ]);

        if (
          !p1 ||
          !p2 ||
          p1.toLowerCase() === zeroAddress ||
          p2.toLowerCase() === zeroAddress
        ) {
          return null;
        }

        const path = encodePacked(
          ["address", "uint24", "address", "uint24", "address"],
          [fromToken.address, fee1, mid.address, fee2, toToken.address],
        );

        const { result } = await client.simulateContract({
          address: CONTRACTS.uniswapV3QuoterV2,
          abi: UNISWAP_V3_QUOTER_V2_ABI,
          functionName: "quoteExactInput",
          args: [path, amountInRaw],
        });

        const [amountOut, , ticksList, gasEstimate] = result;
        const { uiShares, usdPerShare } = computeUsdPerShare(
          fromToken,
          toToken,
          amountInRaw,
          amountOut,
          ethUsd,
        );

        const f1Pct = (fee1 / 10_000).toFixed(2).replace(/\.00$/, "");
        const f2Pct = (fee2 / 10_000).toFixed(2).replace(/\.00$/, "");

        return {
          id: `uni-v3-hop-${mid.symbol}-${fee1}-${fee2}`,
          venue: "Uniswap V3 (2-hop)",
          venueType: "amm_v3_multihop",
          label: `Uniswap V3 via ${mid.symbol} (${f1Pct}%→${f2Pct}%)`,
          pathLabels: [fromToken.symbol, mid.symbol, toToken.symbol],
          feeTierBps: (fee1 + fee2) / 100,
          encodedPathHex: path,
          status: "live",
          amountInRaw: amountInRaw.toString(),
          amountOutRaw: amountOut.toString(),
          amountInFormatted: formatAmount(Number(formatUnits(amountInRaw, fromToken.decimals))),
          amountOutFormatted: formatAmount(Number(formatUnits(amountOut, toToken.decimals))),
          uiSharesFormatted: uiShares !== null ? formatAmount(uiShares, 4) : undefined,
          effectiveUsdPerShare: usdPerShare,
          parityDeltaBps: computeParityDeltaBps(usdPerShare, stockMarket),
          gasEstimate: gasEstimate.toString(),
          gasCostUsd: estimateGasUsd(gasEstimate, ethUsd),
          ticksCrossed: ticksList.reduce((acc, t) => acc + Number(t), 0),
        };
      } catch {
        return null;
      }
    }),
  );

  // Return only the best multihop route per intermediate token to keep table crisp
  const bestByMid = new Map<string, RouteQuote>();
  for (const r of results) {
    if (!r) continue;
    const midKey = r.pathLabels[1];
    const existing = bestByMid.get(midKey);
    if (!existing || BigInt(r.amountOutRaw) > BigInt(existing.amountOutRaw)) {
      bestByMid.set(midKey, r);
    }
  }
  return Array.from(bestByMid.values());
}

async function quoteZeroExIfConfigured(
  fromToken: LiveTokenInfo,
  toToken: LiveTokenInfo,
  amountInRaw: bigint | null,
  stockMarket: MarketPrice | null,
  ethUsd: number | null,
): Promise<RouteQuote> {
  const apiKey = process.env.ZEROEX_API_KEY?.trim();
  if (!apiKey) {
    return {
      id: "0x-rfq",
      venue: "0x RFQ / Aggregator",
      venueType: "rfq_0x",
      label: "0x Permit2 / RFQ",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "unconfigured",
      statusReason: "Set ZEROEX_API_KEY to enable live signed RFQ quotes",
      amountInRaw: "0",
      amountOutRaw: "0",
      amountInFormatted: "0",
      amountOutFormatted: "0",
    };
  }

  if (!amountInRaw || amountInRaw <= 0n) {
    return {
      id: "0x-rfq",
      venue: "0x RFQ / Aggregator",
      venueType: "rfq_0x",
      label: "0x Permit2 / RFQ",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "error",
      statusReason: "0x exact-input quote requires sell amount",
      amountInRaw: "0",
      amountOutRaw: "0",
      amountInFormatted: "0",
      amountOutFormatted: "0",
    };
  }

  try {
    const url = new URL("https://api.0x.org/swap/permit2/price");
    url.searchParams.set("chainId", String(ROBINHOOD_CHAIN_ID));
    url.searchParams.set("sellToken", fromToken.address);
    url.searchParams.set("buyToken", toToken.address);
    url.searchParams.set("sellAmount", amountInRaw.toString());

    const res = await fetch(url.toString(), {
      headers: {
        "0x-api-key": apiKey,
        "0x-version": "v2",
      },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        id: "0x-rfq",
        venue: "0x RFQ / Aggregator",
        venueType: "rfq_0x",
        label: "0x Permit2 / RFQ",
        pathLabels: [fromToken.symbol, toToken.symbol],
        status: "error",
        statusReason: `0x API returned HTTP ${res.status}`,
        amountInRaw: "0",
        amountOutRaw: "0",
        amountInFormatted: "0",
        amountOutFormatted: "0",
      };
    }

    const data = (await res.json()) as {
      buyAmount?: string;
      totalNetworkFee?: string;
      gas?: string;
    };

    if (!data.buyAmount) {
      return {
        id: "0x-rfq",
        venue: "0x RFQ / Aggregator",
        venueType: "rfq_0x",
        label: "0x Permit2 / RFQ",
        pathLabels: [fromToken.symbol, toToken.symbol],
        status: "no_pool",
        statusReason: "No 0x liquidity route returned for this pair",
        amountInRaw: "0",
        amountOutRaw: "0",
        amountInFormatted: "0",
        amountOutFormatted: "0",
      };
    }

    const outRaw = BigInt(data.buyAmount);
    const gasEst = data.gas ? BigInt(data.gas) : null;
    const { uiShares, usdPerShare } = computeUsdPerShare(
      fromToken,
      toToken,
      amountInRaw,
      outRaw,
      ethUsd,
    );

    return {
      id: "0x-rfq",
      venue: "0x RFQ / Aggregator",
      venueType: "rfq_0x",
      label: "0x Permit2 / RFQ",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "live",
      amountInRaw: amountInRaw.toString(),
      amountOutRaw: outRaw.toString(),
      amountInFormatted: formatAmount(Number(formatUnits(amountInRaw, fromToken.decimals))),
      amountOutFormatted: formatAmount(Number(formatUnits(outRaw, toToken.decimals))),
      uiSharesFormatted: uiShares !== null ? formatAmount(uiShares, 4) : undefined,
      effectiveUsdPerShare: usdPerShare,
      parityDeltaBps: computeParityDeltaBps(usdPerShare, stockMarket),
      gasEstimate: gasEst ? gasEst.toString() : null,
      gasCostUsd: estimateGasUsd(gasEst, ethUsd),
    };
  } catch {
    return {
      id: "0x-rfq",
      venue: "0x RFQ / Aggregator",
      venueType: "rfq_0x",
      label: "0x Permit2 / RFQ",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "error",
      statusReason: "0x API request timed out or failed",
      amountInRaw: "0",
      amountOutRaw: "0",
      amountInFormatted: "0",
      amountOutFormatted: "0",
    };
  }
}

export async function getBestFillQuote(params: {
  fromToken: LiveTokenInfo;
  toToken: LiveTokenInfo;
  amount: string;
  mode: "spend" | "shares";
}): Promise<QuoteResponse> {
  const { fromToken, toToken, amount, mode } = params;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + QUOTE_TTL_SECONDS * 1000);
  const client = getPublicClient();

  const stockToken =
    toToken.kind === "stock"
      ? toToken
      : fromToken.kind === "stock"
        ? fromToken
        : null;

  const [blockResult, stockMarket, ethMarket] = await Promise.all([
    client.getBlockNumber().catch(() => null),
    stockToken?.marketTicker ? fetchMarketPrice(stockToken.marketTicker) : Promise.resolve(null),
    fetchMarketPrice("ETH-USD"),
  ]);

  const ethUsd = ethMarket?.price ?? null;
  const rpcReachable = blockResult !== null;

  const parsedNum = Number(amount);
  let amountInRaw: bigint | null = null;
  let exactOutRaw: bigint | null = null;

  if (Number.isFinite(parsedNum) && parsedNum > 0) {
    if (mode === "shares" && toToken.kind === "stock") {
      exactOutRaw = uiSharesToRawUnits(parsedNum, toToken.decimals, toToken.uiMultiplierRaw);
    } else if (mode === "shares" && fromToken.kind === "stock") {
      amountInRaw = uiSharesToRawUnits(parsedNum, fromToken.decimals, fromToken.uiMultiplierRaw);
    } else {
      amountInRaw = parseUnits(parsedNum.toFixed(Math.min(fromToken.decimals, 18)), fromToken.decimals);
    }
  }

  let routes: RouteQuote[] = [];

  if (rpcReachable && (amountInRaw !== null || exactOutRaw !== null)) {
    const [directV3, multihopV3, zeroEx] = await Promise.all([
      quoteUniswapV3Direct(fromToken, toToken, amountInRaw, exactOutRaw, stockMarket, ethUsd),
      amountInRaw !== null
        ? quoteUniswapV3ViaIntermediate(fromToken, toToken, amountInRaw, stockMarket, ethUsd)
        : Promise.resolve([]),
      quoteZeroExIfConfigured(fromToken, toToken, amountInRaw, stockMarket, ethUsd),
    ]);

    const splitRoute =
      amountInRaw !== null
        ? await quoteUniswapV3Split(fromToken, toToken, amountInRaw, directV3, stockMarket, ethUsd)
        : null;

    routes = [...directV3, ...multihopV3, ...(splitRoute ? [splitRoute] : []), zeroEx];
  } else {
    routes = [
      {
        id: "uni-v3-status",
        venue: "Uniswap V3",
        venueType: "amm_v3_direct",
        label: "Uniswap V3 (all fee tiers)",
        pathLabels: [fromToken.symbol, toToken.symbol],
        status: "error",
        statusReason: rpcReachable
          ? "Enter a valid positive amount"
          : "Robinhood Chain RPC unreachable from this environment",
        amountInRaw: "0",
        amountOutRaw: "0",
        amountInFormatted: "0",
        amountOutFormatted: "0",
      },
    ];
  }

  // Transparent upcoming venue adapters (never mocked)
  routes.push(
    {
      id: "rialto-prop-amm",
      venue: "Rialto",
      venueType: "prop_amm_rialto",
      label: "Rialto propAMM / Stylus RFQ",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "pending_adapter",
      statusReason: "Partner RFQ adapter — allowlistable in Route4663.sol once provisioned",
      amountInRaw: "0",
      amountOutRaw: "0",
      amountInFormatted: "0",
      amountOutFormatted: "0",
    },
    {
      id: "1inch-agg",
      venue: "1inch",
      venueType: "aggregator_1inch",
      label: "1inch Fusion / Router",
      pathLabels: [fromToken.symbol, toToken.symbol],
      status: "pending_adapter",
      statusReason: "Set ONEINCH_API_KEY once 1inch supports Chain 4663",
      amountInRaw: "0",
      amountOutRaw: "0",
      amountInFormatted: "0",
      amountOutFormatted: "0",
    },
  );

  const liveRoutes = routes.filter((r) => r.status === "live");
  const isExactOut = exactOutRaw !== null;

  liveRoutes.sort((a, b) => {
    if (isExactOut) {
      const diff = BigInt(a.amountInRaw) - BigInt(b.amountInRaw);
      return diff < 0n ? -1 : diff > 0n ? 1 : 0;
    }
    const diff = BigInt(b.amountOutRaw) - BigInt(a.amountOutRaw);
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  });

  const bestRoute = liveRoutes[0] ?? null;
  const worstLiveRoute = liveRoutes.length > 1 ? liveRoutes[liveRoutes.length - 1] : null;

  let savingsOutFormatted: string | null = null;
  let savingsUsd: number | null = null;
  let savingsBps: number | null = null;

  if (bestRoute && worstLiveRoute) {
    if (isExactOut) {
      const diffRaw = BigInt(worstLiveRoute.amountInRaw) - BigInt(bestRoute.amountInRaw);
      const diffFloat = Number(formatUnits(diffRaw, fromToken.decimals));
      const worstFloat = Number(formatUnits(BigInt(worstLiveRoute.amountInRaw), fromToken.decimals));
      savingsOutFormatted = `${formatAmount(diffFloat)} ${fromToken.symbol}`;
      savingsBps = worstFloat > 0 ? Math.round((diffFloat / worstFloat) * 10_000) : null;
      if (fromToken.kind === "stable") savingsUsd = diffFloat;
      else if (fromToken.kind === "native_wrapped" && ethUsd) savingsUsd = diffFloat * ethUsd;
    } else {
      const diffRaw = BigInt(bestRoute.amountOutRaw) - BigInt(worstLiveRoute.amountOutRaw);
      const diffFloat = Number(formatUnits(diffRaw, toToken.decimals));
      const worstFloat = Number(formatUnits(BigInt(worstLiveRoute.amountOutRaw), toToken.decimals));
      savingsOutFormatted = `${formatAmount(diffFloat)} ${toToken.symbol}`;
      savingsBps = worstFloat > 0 ? Math.round((diffFloat / worstFloat) * 10_000) : null;
      if (toToken.kind === "stable") savingsUsd = diffFloat;
      else if (toToken.kind === "native_wrapped" && ethUsd) savingsUsd = diffFloat * ethUsd;
      else if (toToken.kind === "stock" && stockMarket) {
        const uiDiff = rawToUiShares(diffRaw, toToken.decimals, toToken.uiMultiplierRaw);
        savingsUsd = uiDiff * stockMarket.price;
      }
    }
    bestRoute.isBest = true;
    bestRoute.advantageOutFormatted = savingsOutFormatted ?? undefined;
    bestRoute.advantageUsd = savingsUsd;
  } else if (bestRoute) {
    bestRoute.isBest = true;
  }

  // Sort response routes: live sorted best-first, then others
  const statusOrder: Record<RouteQuote["status"], number> = {
    live: 0,
    unconfigured: 1,
    pending_adapter: 2,
    no_pool: 3,
    error: 4,
  };
  routes.sort((a, b) => {
    if (a.status === "live" && b.status === "live") {
      if (isExactOut) {
        const diff = BigInt(a.amountInRaw) - BigInt(b.amountInRaw);
        return diff < 0n ? -1 : diff > 0n ? 1 : 0;
      }
      const diff = BigInt(b.amountOutRaw) - BigInt(a.amountOutRaw);
      return diff < 0n ? -1 : diff > 0n ? 1 : 0;
    }
    return statusOrder[a.status] - statusOrder[b.status];
  });

  return {
    chainId: ROBINHOOD_CHAIN_ID,
    rpcReachable,
    rpcError: rpcReachable
      ? undefined
      : "Could not reach Robinhood Chain RPC. Check ROBINHOOD_RPC_URL or network connectivity.",
    blockNumber: blockResult !== null ? blockResult.toString() : null,
    quotedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ttlSeconds: QUOTE_TTL_SECONDS,
    mode,
    fromToken,
    toToken,
    requestedAmount: amount,
    marketParity: {
      stockTicker: stockToken?.marketTicker ?? null,
      stockMarket,
      ethUsd,
    },
    bestRoute,
    worstLiveRoute,
    savingsVsWorst: {
      amountOut: savingsOutFormatted,
      usdValue: savingsUsd,
      bps: savingsBps,
    },
    routes,
  };
}

export async function runParityScanner(
  probeSizeUsdg = "500",
): Promise<ScannerResponse> {
  const client = getPublicClient();
  const blockResult = await client.getBlockNumber().catch(() => null);
  const rpcReachable = blockResult !== null;

  const usdgInfo = await getLiveTokenInfo(BASE_TOKENS.USDG);
  const ethMarket = await fetchMarketPrice("ETH-USD");
  const ethUsd = ethMarket?.price ?? null;
  const amountInRaw = parseUnits(probeSizeUsdg, usdgInfo.decimals);

  const rows: ScannerRow[] = await Promise.all(
    VERIFIED_STOCK_TOKENS.map(async (tokenCfg) => {
      const [tokenInfo, market] = await Promise.all([
        getLiveTokenInfo(tokenCfg),
        tokenCfg.marketTicker ? fetchMarketPrice(tokenCfg.marketTicker) : Promise.resolve(null),
      ]);

      if (!rpcReachable) {
        return {
          token: tokenInfo,
          market,
          bestPoolFeeBps: null,
          bestPoolAddress: null,
          bestVenueLabel: null,
          dexUsdPerShare: null,
          parityDeltaBps: null,
          liquidityLabel: "rpc_unavailable",
          activePoolsCount: 0,
          probeSizeUsdg,
        };
      }

      const [direct, hop] = await Promise.all([
        quoteUniswapV3Direct(usdgInfo, tokenInfo, amountInRaw, null, market, ethUsd),
        quoteUniswapV3ViaIntermediate(usdgInfo, tokenInfo, amountInRaw, market, ethUsd),
      ]);

      const allLive = [...direct, ...hop].filter((r) => r.status === "live");
      allLive.sort((a, b) => {
        const diff = BigInt(b.amountOutRaw) - BigInt(a.amountOutRaw);
        return diff < 0n ? -1 : diff > 0n ? 1 : 0;
      });

      const best = allLive[0] ?? null;

      return {
        token: tokenInfo,
        market,
        bestPoolFeeBps: best?.feeTierBps ?? null,
        bestPoolAddress: best?.poolAddress ?? null,
        bestVenueLabel: best?.label ?? null,
        dexUsdPerShare: best?.effectiveUsdPerShare ?? null,
        parityDeltaBps: best?.parityDeltaBps ?? null,
        liquidityLabel: best ? "live" : "no_pool",
        activePoolsCount: direct.filter((r) => r.poolAddress).length,
        probeSizeUsdg,
      };
    }),
  );

  // Sort biggest discounts first (lowest parityDeltaBps)
  rows.sort((a, b) => {
    if (a.parityDeltaBps === null && b.parityDeltaBps === null) return 0;
    if (a.parityDeltaBps === null) return 1;
    if (b.parityDeltaBps === null) return -1;
    return a.parityDeltaBps - b.parityDeltaBps;
  });

  return {
    chainId: ROBINHOOD_CHAIN_ID,
    rpcReachable,
    rpcError: rpcReachable
      ? undefined
      : "Robinhood Chain RPC unreachable from this environment.",
    blockNumber: blockResult !== null ? blockResult.toString() : null,
    scannedAt: new Date().toISOString(),
    probeSizeUsdg,
    rows,
  };
}
