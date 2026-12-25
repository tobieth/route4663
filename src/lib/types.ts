import type { TokenConfig } from "./constants";

export type MarketSession = "REGULAR" | "PRE" | "POST" | "CLOSED" | "UNKNOWN";

export interface LiveTokenInfo extends TokenConfig {
  uiMultiplierRaw: string;
  uiMultiplier: number;
  multiplierSource: "erc8056_onchain" | "fixed_1.0" | "rpc_unavailable";
  onchainDecimals?: number;
}

export interface MarketPrice {
  ticker: string;
  price: number;
  regularPrice: number | null;
  previousClose: number | null;
  session: MarketSession;
  changePct: number | null;
  currency: string;
  updatedAt: string;
  source: "yahoo_finance";
}

export type VenueStatus =
  | "live"
  | "no_pool"
  | "unconfigured"
  | "pending_adapter"
  | "error";

export interface SplitLegQuote {
  label: string;
  fee?: number;
  pathHex?: string;
  amountInRaw: string;
  amountOutRaw: string;
  sharePct: number;
}

export interface RouteQuote {
  id: string;
  venue: string;
  venueType:
    | "amm_v3_direct"
    | "amm_v3_multihop"
    | "amm_v3_split"
    | "rfq_0x"
    | "prop_amm_rialto"
    | "aggregator_1inch";
  label: string;
  pathLabels: string[];
  /** Uniswap V3 pool fee tier in hundredths of a bip (e.g. 500 = 0.05%) */
  rawFee?: number;
  /** Fee tier in basis points (e.g. 5 = 0.05%) */
  feeTierBps?: number;
  /** Encoded Uniswap V3 path hex for exactInput multi-hop execution */
  encodedPathHex?: string;
  /** Split legs when venueType === "amm_v3_split" */
  splitLegs?: SplitLegQuote[];
  poolAddress?: string;
  status: VenueStatus;
  statusReason?: string;
  amountInRaw: string;
  amountOutRaw: string;
  amountInFormatted: string;
  amountOutFormatted: string;
  /** ERC-8056 UI-scaled share amount for the stock leg (if applicable) */
  uiSharesFormatted?: string;
  /** Implied USD price per 1 UI share (when paired with USDG or WETH w/ price) */
  effectiveUsdPerShare?: number | null;
  /** Positive = premium vs Wall Street, Negative = discount vs Wall Street */
  parityDeltaBps?: number | null;
  gasEstimate?: string | null;
  gasCostUsd?: number | null;
  ticksCrossed?: number | null;
  isBest?: boolean;
  /** Positive delta in output token vs worst live quote */
  advantageOutFormatted?: string;
  advantageUsd?: number | null;
}

export interface QuoteResponse {
  chainId: number;
  rpcReachable: boolean;
  rpcError?: string;
  blockNumber: string | null;
  quotedAt: string;
  expiresAt: string;
  ttlSeconds: number;
  mode: "spend" | "shares";
  fromToken: LiveTokenInfo;
  toToken: LiveTokenInfo;
  requestedAmount: string;
  marketParity: {
    stockTicker: string | null;
    stockMarket: MarketPrice | null;
    ethUsd: number | null;
  };
  bestRoute: RouteQuote | null;
  worstLiveRoute: RouteQuote | null;
  savingsVsWorst: {
    amountOut: string | null;
    usdValue: number | null;
    bps: number | null;
  };
  routes: RouteQuote[];
}

export interface ScannerRow {
  token: LiveTokenInfo;
  market: MarketPrice | null;
  bestPoolFeeBps: number | null;
  bestPoolAddress: string | null;
  bestVenueLabel: string | null;
  dexUsdPerShare: number | null;
  parityDeltaBps: number | null;
  liquidityLabel: "live" | "no_pool" | "rpc_unavailable";
  activePoolsCount: number;
  probeSizeUsdg: string;
}

export interface ScannerResponse {
  chainId: number;
  rpcReachable: boolean;
  rpcError?: string;
  blockNumber: string | null;
  scannedAt: string;
  probeSizeUsdg: string;
  rows: ScannerRow[];
}

export interface HealthResponse {
  status: "ok" | "degraded";
  chainId: number;
  rpcUrl: string;
  rpcReachable: boolean;
  blockNumber: string | null;
  latencyMs: number | null;
  error?: string;
  integrations: {
    uniswapV3: "live";
    zeroExRfq: "live" | "unconfigured";
    rialtoPropAmm: "pending_adapter";
    oneInch: "pending_adapter";
    yahooParity: "live";
  };
  routerAddress: string | null;
  executionMode: "route4663" | "swaprouter02";
  checkedAt: string;
}

export interface FeesTokenStat {
  symbol: string;
  address: string;
  decimals: number;
  feesRaw: string;
  feesFormatted: string;
  volumeInRaw: string;
  volumeInFormatted: string;
}

export interface FeesResponse {
  chainId: number;
  rpcReachable: boolean;
  routerDeployed: boolean;
  routerAddress: string | null;
  fallbackRouter: string;
  feeBps: number | null;
  maxFeeBps: number;
  feeRecipient: string | null;
  paused: boolean | null;
  totalSwaps: string;
  tokenStats: FeesTokenStat[];
  checkedAt: string;
  error?: string;
}

export interface ExecutedTradeRecord {
  txHash: string;
  timestamp: string;
  fromSymbol: string;
  toSymbol: string;
  amountInFormatted: string;
  amountOutFormatted: string;
  uiSharesFormatted?: string;
  routeLabel: string;
  executionTarget: "Route4663" | "SwapRouter02";
  savingsUsd?: number | null;
  effectiveUsdPerShare?: number | null;
  parityDeltaBps?: number | null;
}
