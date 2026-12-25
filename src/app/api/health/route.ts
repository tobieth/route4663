import { NextResponse } from "next/server";
import { getPublicClient, robinhoodRpcUrl } from "@/lib/chain";
import { ROBINHOOD_CHAIN_ID } from "@/lib/constants";
import { getConfiguredRouterAddress } from "@/lib/routerAbi";
import type { HealthResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  const client = getPublicClient();

  let blockNumber: string | null = null;
  let error: string | undefined;

  try {
    const bn = await client.getBlockNumber();
    blockNumber = bn.toString();
  } catch (err) {
    error = err instanceof Error ? err.message : "RPC unreachable";
  }

  const latencyMs = blockNumber !== null ? Date.now() - started : null;
  const zeroExConfigured = Boolean(process.env.ZEROEX_API_KEY?.trim());
  const routerAddress = getConfiguredRouterAddress();

  const payload: HealthResponse = {
    status: blockNumber !== null ? "ok" : "degraded",
    chainId: ROBINHOOD_CHAIN_ID,
    rpcUrl: robinhoodRpcUrl,
    rpcReachable: blockNumber !== null,
    blockNumber,
    latencyMs,
    error,
    integrations: {
      uniswapV3: "live",
      zeroExRfq: zeroExConfigured ? "live" : "unconfigured",
      rialtoPropAmm: "pending_adapter",
      oneInch: "pending_adapter",
      yahooParity: "live",
    },
    routerAddress,
    executionMode: routerAddress ? "route4663" : "swaprouter02",
    checkedAt: new Date().toISOString(),
  };

  return NextResponse.json(payload);
}
