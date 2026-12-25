import { NextResponse } from "next/server";
import { formatUnits } from "viem";
import { getPublicClient } from "@/lib/chain";
import {
  ALL_VERIFIED_TOKENS,
  CONTRACTS,
  ROBINHOOD_CHAIN_ID,
} from "@/lib/constants";
import { getConfiguredRouterAddress, ROUTE4663_ABI } from "@/lib/routerAbi";
import type { FeesResponse, FeesTokenStat } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const routerAddress = getConfiguredRouterAddress();
  const checkedAt = new Date().toISOString();

  if (!routerAddress) {
    const payload: FeesResponse = {
      chainId: ROBINHOOD_CHAIN_ID,
      rpcReachable: true,
      routerDeployed: false,
      routerAddress: null,
      fallbackRouter: CONTRACTS.uniswapV3SwapRouter02,
      feeBps: 0,
      maxFeeBps: 15,
      feeRecipient: null,
      paused: false,
      totalSwaps: "0",
      tokenStats: ALL_VERIFIED_TOKENS.map((t) => ({
        symbol: t.symbol,
        address: t.address,
        decimals: t.decimals,
        feesRaw: "0",
        feesFormatted: "0",
        volumeInRaw: "0",
        volumeInFormatted: "0",
      })),
      checkedAt,
    };
    return NextResponse.json(payload);
  }

  const client = getPublicClient();

  try {
    const [feeBps, maxFeeBps, feeRecipient, paused, totalSwaps] = await Promise.all([
      client.readContract({ address: routerAddress, abi: ROUTE4663_ABI, functionName: "feeBps" }),
      client.readContract({ address: routerAddress, abi: ROUTE4663_ABI, functionName: "MAX_FEE_BPS" }),
      client.readContract({ address: routerAddress, abi: ROUTE4663_ABI, functionName: "feeRecipient" }),
      client.readContract({ address: routerAddress, abi: ROUTE4663_ABI, functionName: "paused" }),
      client.readContract({ address: routerAddress, abi: ROUTE4663_ABI, functionName: "totalSwaps" }),
    ]);

    const tokenStats: FeesTokenStat[] = await Promise.all(
      ALL_VERIFIED_TOKENS.map(async (t) => {
        const [feesRaw, volRaw] = await Promise.all([
          client.readContract({
            address: routerAddress,
            abi: ROUTE4663_ABI,
            functionName: "totalFeesByToken",
            args: [t.address],
          }),
          client.readContract({
            address: routerAddress,
            abi: ROUTE4663_ABI,
            functionName: "totalVolumeInByToken",
            args: [t.address],
          }),
        ]);
        return {
          symbol: t.symbol,
          address: t.address,
          decimals: t.decimals,
          feesRaw: feesRaw.toString(),
          feesFormatted: Number(formatUnits(feesRaw, t.decimals)).toLocaleString("en-US", {
            maximumFractionDigits: 6,
          }),
          volumeInRaw: volRaw.toString(),
          volumeInFormatted: Number(formatUnits(volRaw, t.decimals)).toLocaleString("en-US", {
            maximumFractionDigits: 4,
          }),
        };
      }),
    );

    const payload: FeesResponse = {
      chainId: ROBINHOOD_CHAIN_ID,
      rpcReachable: true,
      routerDeployed: true,
      routerAddress,
      fallbackRouter: CONTRACTS.uniswapV3SwapRouter02,
      feeBps: Number(feeBps),
      maxFeeBps: Number(maxFeeBps),
      feeRecipient,
      paused,
      totalSwaps: totalSwaps.toString(),
      tokenStats,
      checkedAt,
    };
    return NextResponse.json(payload);
  } catch (err) {
    const payload: FeesResponse = {
      chainId: ROBINHOOD_CHAIN_ID,
      rpcReachable: false,
      routerDeployed: true,
      routerAddress,
      fallbackRouter: CONTRACTS.uniswapV3SwapRouter02,
      feeBps: null,
      maxFeeBps: 15,
      feeRecipient: null,
      paused: null,
      totalSwaps: "0",
      tokenStats: [],
      checkedAt,
      error: err instanceof Error ? err.message : "Failed to read Route4663 router contract",
    };
    return NextResponse.json(payload);
  }
}
