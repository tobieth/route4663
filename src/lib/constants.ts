import type { Address } from "viem";

export const ROBINHOOD_CHAIN_ID = 4663;
export const ROBINHOOD_TESTNET_CHAIN_ID = 46630;
export const ROBINHOOD_PUBLIC_RPC = "https://rpc.mainnet.chain.robinhood.com";
export const ROBINHOOD_EXPLORER_URL = "https://robinhoodchain.blockscout.com";

export const CONTRACTS = {
  uniswapV3Factory: "0x1f7d7550B1b028f7571E69A784071F0205FD2EfA" as Address,
  uniswapV3QuoterV2: "0x33e885eD0Ec9bF04EcfB19341582aADCb4c8A9E7" as Address,
  uniswapV3SwapRouter02: "0xcaf6c0d489b4b0870f032227d8db547848df5cb2" as Address,
  uniswapV4PoolManager: "0x8366a39cc670b4001a1121b8f6a443a643e40951" as Address,
  uniswapV4Quoter: "0x8dc178efb8111bb0973dd9d722ebeff267c98f94" as Address,
  uniswapV4UniversalRouter: "0x8876789976dEcBfCbBbe364623C63652db8C0904" as Address,
  chainlinkVerifierProxy: "0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7" as Address,
} as const;

export const UNISWAP_V3_FEE_TIERS = [100, 500, 3000, 10000] as const;

export interface TokenConfig {
  symbol: string;
  name: string;
  address: Address;
  decimals: number;
  kind: "stable" | "native_wrapped" | "stock";
  /** Wall Street ticker for parity reference (only for stock tokens) */
  marketTicker?: string;
  /** Whether contract implements ERC-8056 uiMultiplier() */
  isErc8056: boolean;
  verified: boolean;
}

export const BASE_TOKENS: Record<"USDG" | "WETH", TokenConfig> = {
  USDG: {
    symbol: "USDG",
    name: "Global Dollar",
    address: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
    decimals: 6,
    kind: "stable",
    isErc8056: false,
    verified: true,
  },
  WETH: {
    symbol: "WETH",
    name: "Wrapped Ether",
    address: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
    decimals: 18,
    kind: "native_wrapped",
    marketTicker: "ETH-USD",
    isErc8056: false,
    verified: true,
  },
};

export const VERIFIED_STOCK_TOKENS: TokenConfig[] = [
  {
    symbol: "NVDA",
    name: "NVIDIA • Robinhood Token",
    address: "0xd0601CE157Db5bdC3162BbaC2a2C8aF5320D9EEC",
    decimals: 18,
    kind: "stock",
    marketTicker: "NVDA",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "TSLA",
    name: "Tesla • Robinhood Token",
    address: "0x322F0929c4625eD5bAd873c95208D54E1c003b2d",
    decimals: 18,
    kind: "stock",
    marketTicker: "TSLA",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "AAPL",
    name: "Apple • Robinhood Token",
    address: "0xaF3D76f1834A1d425780943C99Ea8A608f8a93f9",
    decimals: 18,
    kind: "stock",
    marketTicker: "AAPL",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "AMZN",
    name: "Amazon • Robinhood Token",
    address: "0x12f190a9F9d7D37a250758b26824B97CE941bF54",
    decimals: 18,
    kind: "stock",
    marketTicker: "AMZN",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "MSFT",
    name: "Microsoft • Robinhood Token",
    address: "0xe93237C50D904957Cf27E7B1133b510C669c2e74",
    decimals: 18,
    kind: "stock",
    marketTicker: "MSFT",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "GOOGL",
    name: "Alphabet Class A • Robinhood Token",
    address: "0x2e0847E8910a9732eB3fb1bb4b70a580ADAD4FE3",
    decimals: 18,
    kind: "stock",
    marketTicker: "GOOGL",
    isErc8056: true,
    verified: true,
  },
  {
    symbol: "SPY",
    name: "SPDR S&P 500 ETF • Robinhood Token",
    address: "0x117cc2133c37b721f49de2a7a74833232b3b4c0c",
    decimals: 18,
    kind: "stock",
    marketTicker: "SPY",
    isErc8056: true,
    verified: true,
  },
];

export const ALL_VERIFIED_TOKENS: TokenConfig[] = [
  BASE_TOKENS.USDG,
  BASE_TOKENS.WETH,
  ...VERIFIED_STOCK_TOKENS,
];

export function findVerifiedToken(symbolOrAddress: string): TokenConfig | undefined {
  const needle = symbolOrAddress.trim().toLowerCase();
  return ALL_VERIFIED_TOKENS.find(
    (t) => t.symbol.toLowerCase() === needle || t.address.toLowerCase() === needle,
  );
}

export const ERC20_ABI = [
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
  {
    name: "symbol",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
  {
    name: "name",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string" }],
  },
] as const;

/** ERC-8056 Scaled UI Amount Extension */
export const ERC8056_ABI = [
  {
    name: "uiMultiplier",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;

export const UNISWAP_V3_FACTORY_ABI = [
  {
    name: "getPool",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "tokenA", type: "address" },
      { name: "tokenB", type: "address" },
      { name: "fee", type: "uint24" },
    ],
    outputs: [{ name: "pool", type: "address" }],
  },
] as const;

export const UNISWAP_V3_POOL_ABI = [
  {
    name: "liquidity",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint128" }],
  },
  {
    name: "slot0",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "sqrtPriceX96", type: "uint160" },
      { name: "tick", type: "int24" },
      { name: "observationIndex", type: "uint16" },
      { name: "observationCardinality", type: "uint16" },
      { name: "observationCardinalityNext", type: "uint16" },
      { name: "feeProtocol", type: "uint8" },
      { name: "unlocked", type: "bool" },
    ],
  },
] as const;

export const UNISWAP_V3_QUOTER_V2_ABI = [
  {
    name: "quoteExactInputSingle",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "tokenIn", type: "address" },
          { name: "tokenOut", type: "address" },
          { name: "amountIn", type: "uint256" },
          { name: "fee", type: "uint24" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
        ],
      },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "sqrtPriceX96After", type: "uint160" },
      { name: "initializedTicksCrossed", type: "uint32" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
  {
    name: "quoteExactOutputSingle",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "tokenIn", type: "address" },
          { name: "tokenOut", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "fee", type: "uint24" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
        ],
      },
    ],
    outputs: [
      { name: "amountIn", type: "uint256" },
      { name: "sqrtPriceX96After", type: "uint160" },
      { name: "initializedTicksCrossed", type: "uint32" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
  {
    name: "quoteExactInput",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "path", type: "bytes" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "sqrtPriceX96AfterList", type: "uint160[]" },
      { name: "initializedTicksCrossedList", type: "uint32[]" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
] as const;
