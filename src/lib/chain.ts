import {
  createPublicClient,
  defineChain,
  formatUnits,
  http,
  isAddress,
  type Address,
} from "viem";
import {
  ERC20_ABI,
  ERC8056_ABI,
  findVerifiedToken,
  ROBINHOOD_CHAIN_ID,
  ROBINHOOD_EXPLORER_URL,
  ROBINHOOD_PUBLIC_RPC,
  type TokenConfig,
} from "./constants";
import type { LiveTokenInfo } from "./types";

export const robinhoodRpcUrl =
  process.env.ROBINHOOD_RPC_URL?.trim() || ROBINHOOD_PUBLIC_RPC;

export const robinhoodChain = defineChain({
  id: ROBINHOOD_CHAIN_ID,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [robinhoodRpcUrl] },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: ROBINHOOD_EXPLORER_URL },
  },
});

const globalForClient = globalThis as unknown as {
  __rhPublicClient?: ReturnType<typeof createPublicClient>;
};

export function getPublicClient() {
  if (!globalForClient.__rhPublicClient) {
    globalForClient.__rhPublicClient = createPublicClient({
      chain: robinhoodChain,
      transport: http(robinhoodRpcUrl, {
        timeout: 8_000,
        retryCount: 1,
      }),
    });
  }
  return globalForClient.__rhPublicClient;
}

const tokenCache = new Map<string, { info: LiveTokenInfo; ts: number }>();
const TOKEN_CACHE_MS = 30_000;

export async function resolveTokenConfig(
  symbolOrAddress: string,
): Promise<TokenConfig | null> {
  const verified = findVerifiedToken(symbolOrAddress);
  if (verified) return verified;

  if (!isAddress(symbolOrAddress)) return null;

  const client = getPublicClient();
  const address = symbolOrAddress as Address;

  try {
    const [symbol, name, decimals] = await Promise.all([
      client.readContract({ address, abi: ERC20_ABI, functionName: "symbol" }),
      client.readContract({ address, abi: ERC20_ABI, functionName: "name" }),
      client.readContract({ address, abi: ERC20_ABI, functionName: "decimals" }),
    ]);

    let isErc8056 = false;
    try {
      const m = await client.readContract({
        address,
        abi: ERC8056_ABI,
        functionName: "uiMultiplier",
      });
      if (m > 0n) isErc8056 = true;
    } catch {
      isErc8056 = false;
    }

    return {
      symbol,
      name,
      address,
      decimals: Number(decimals),
      kind: isErc8056 ? "stock" : "stable",
      isErc8056,
      verified: false,
    };
  } catch {
    return null;
  }
}

export async function getLiveTokenInfo(
  token: TokenConfig,
): Promise<LiveTokenInfo> {
  const key = token.address.toLowerCase();
  const cached = tokenCache.get(key);
  if (cached && Date.now() - cached.ts < TOKEN_CACHE_MS) {
    return cached.info;
  }

  if (!token.isErc8056) {
    const info: LiveTokenInfo = {
      ...token,
      uiMultiplierRaw: "1000000000000000000",
      uiMultiplier: 1,
      multiplierSource: "fixed_1.0",
    };
    tokenCache.set(key, { info, ts: Date.now() });
    return info;
  }

  const client = getPublicClient();
  try {
    const [multiplierRaw, onchainDecimals] = await Promise.all([
      client.readContract({
        address: token.address,
        abi: ERC8056_ABI,
        functionName: "uiMultiplier",
      }),
      client
        .readContract({
          address: token.address,
          abi: ERC20_ABI,
          functionName: "decimals",
        })
        .catch(() => token.decimals),
    ]);

    const uiMultiplier = Number(formatUnits(multiplierRaw, 18));
    const info: LiveTokenInfo = {
      ...token,
      decimals: Number(onchainDecimals),
      onchainDecimals: Number(onchainDecimals),
      uiMultiplierRaw: multiplierRaw.toString(),
      uiMultiplier: Number.isFinite(uiMultiplier) && uiMultiplier > 0 ? uiMultiplier : 1,
      multiplierSource: "erc8056_onchain",
    };
    tokenCache.set(key, { info, ts: Date.now() });
    return info;
  } catch {
    return {
      ...token,
      uiMultiplierRaw: "1000000000000000000",
      uiMultiplier: 1,
      multiplierSource: "rpc_unavailable",
    };
  }
}

export function rawToUiShares(
  rawAmount: bigint,
  decimals: number,
  uiMultiplierRaw: string,
): number {
  const mult = BigInt(uiMultiplierRaw);
  const rawUnits = Number(formatUnits(rawAmount, decimals));
  const multFloat = Number(formatUnits(mult, 18));
  if (!Number.isFinite(rawUnits) || !Number.isFinite(multFloat) || multFloat <= 0) {
    return rawUnits;
  }
  return rawUnits * multFloat;
}

export function uiSharesToRawUnits(
  sharesFloat: number,
  decimals: number,
  uiMultiplierRaw: string,
): bigint {
  const multFloat = Number(formatUnits(BigInt(uiMultiplierRaw), 18));
  const rawFloat = multFloat > 0 ? sharesFloat / multFloat : sharesFloat;
  const fixed = rawFloat.toFixed(Math.min(decimals, 18));
  const [whole, frac = ""] = fixed.split(".");
  const padded = (frac + "0".repeat(decimals)).slice(0, decimals);
  return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(padded || "0");
}
