import { NextRequest, NextResponse } from "next/server";
import { getLiveTokenInfo, resolveTokenConfig } from "@/lib/chain";
import { ALL_VERIFIED_TOKENS, ROBINHOOD_CHAIN_ID } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const lookup = req.nextUrl.searchParams.get("address");

  if (lookup) {
    const config = await resolveTokenConfig(lookup);
    if (!config) {
      return NextResponse.json(
        { error: "Could not resolve ERC-20 token on Robinhood Chain (4663)" },
        { status: 404 },
      );
    }
    const info = await getLiveTokenInfo(config);
    return NextResponse.json({ chainId: ROBINHOOD_CHAIN_ID, token: info });
  }

  const tokens = await Promise.all(
    ALL_VERIFIED_TOKENS.map((token) => getLiveTokenInfo(token)),
  );

  return NextResponse.json({
    chainId: ROBINHOOD_CHAIN_ID,
    count: tokens.length,
    tokens,
    fetchedAt: new Date().toISOString(),
  });
}
