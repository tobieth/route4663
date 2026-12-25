import { NextRequest, NextResponse } from "next/server";
import { getLiveTokenInfo, resolveTokenConfig } from "@/lib/chain";
import {
  ALL_VERIFIED_TOKENS,
  CONTRACTS,
  ROBINHOOD_CHAIN_ID,
} from "@/lib/constants";
import { getBestFillQuote, runParityScanner } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const MCP_SERVER_INFO = {
  name: "route4663-stockdex-mcp",
  version: "0.1.0",
  chainId: ROBINHOOD_CHAIN_ID,
  description:
    "Read-only ERC-8056-aware Best-Fill Execution Router & Wall Street Parity MCP server for Robinhood Chain (Chain ID 4663).",
};

const MCP_TOOLS = [
  {
    name: "list_stock_tokens",
    description:
      "List verified ERC-20 and ERC-8056 tokenized stock contracts on Robinhood Chain (4663) with live uiMultiplier() readings.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_token_multiplier",
    description:
      "Read the live ERC-8056 uiMultiplier() (18 decimals) for any verified ticker or custom 0x address on Chain 4663.",
    inputSchema: {
      type: "object",
      properties: {
        token: {
          type: "string",
          description: "Ticker (e.g. NVDA, TSLA, AAPL) or 0x contract address on Chain 4663.",
        },
      },
      required: ["token"],
    },
  },
  {
    name: "quote_best_fill",
    description:
      "Compare live Uniswap V3 direct fee tiers, 2-hop routes, and optional 0x RFQ quotes for any pair on Robinhood Chain (4663), normalized for ERC-8056 uiMultiplier() and compared against Wall Street spot parity.",
    inputSchema: {
      type: "object",
      properties: {
        from: {
          type: "string",
          description: "Input token symbol or 0x address (default: USDG).",
        },
        to: {
          type: "string",
          description: "Output token symbol or 0x address (default: NVDA).",
        },
        amount: {
          type: "string",
          description: "Positive decimal trade amount (default: '500').",
        },
        mode: {
          type: "string",
          enum: ["spend", "shares"],
          description: "Use 'spend' for exact input amount or 'shares' for exact ERC-8056 UI share amount.",
        },
      },
      required: ["from", "to", "amount"],
    },
  },
  {
    name: "scan_market_parity",
    description:
      "Scan all verified Robinhood Chain stock tokens against live Wall Street prices and rank discounts/premiums (bps).",
    inputSchema: {
      type: "object",
      properties: {
        probeSizeUsdg: {
          type: "string",
          description: "Probe order size in USDG (default: '500').",
        },
      },
    },
  },
];

export async function GET() {
  return NextResponse.json({
    server: MCP_SERVER_INFO,
    protocol: "JSON-RPC 2.0 (POST /api/mcp)",
    contracts: CONTRACTS,
    tools: MCP_TOOLS,
  });
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: {
    name?: string;
    arguments?: Record<string, unknown>;
  };
}

export async function POST(req: NextRequest) {
  let body: JsonRpcRequest;
  try {
    body = (await req.json()) as JsonRpcRequest;
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Invalid JSON payload" },
      },
      { status: 400 },
    );
  }

  const id = body.id ?? null;
  const method = body.method;

  if (method === "initialize") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: MCP_SERVER_INFO,
      },
    });
  }

  if (method === "tools/list") {
    return NextResponse.json({
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (method === "tools/call") {
    const toolName = body.params?.name;
    const args = body.params?.arguments ?? {};

    try {
      let data: unknown;

      if (toolName === "list_stock_tokens") {
        const tokens = await Promise.all(
          ALL_VERIFIED_TOKENS.map((t) => getLiveTokenInfo(t)),
        );
        data = { chainId: ROBINHOOD_CHAIN_ID, tokens };
      } else if (toolName === "get_token_multiplier") {
        const tokenArg = String(args.token ?? "").trim();
        const cfg = await resolveTokenConfig(tokenArg);
        if (!cfg) {
          throw new Error(`Token not found on Chain 4663: ${tokenArg}`);
        }
        data = await getLiveTokenInfo(cfg);
      } else if (toolName === "quote_best_fill") {
        const fromArg = String(args.from ?? "USDG").trim();
        const toArg = String(args.to ?? "NVDA").trim();
        const amountArg = String(args.amount ?? "500").trim();
        const modeArg = args.mode === "shares" ? "shares" : "spend";

        const [fromCfg, toCfg] = await Promise.all([
          resolveTokenConfig(fromArg),
          resolveTokenConfig(toArg),
        ]);
        if (!fromCfg) throw new Error(`Unknown input token: ${fromArg}`);
        if (!toCfg) throw new Error(`Unknown output token: ${toArg}`);

        const [fromToken, toToken] = await Promise.all([
          getLiveTokenInfo(fromCfg),
          getLiveTokenInfo(toCfg),
        ]);
        data = await getBestFillQuote({
          fromToken,
          toToken,
          amount: amountArg,
          mode: modeArg,
        });
      } else if (toolName === "scan_market_parity") {
        const probe = String(args.probeSizeUsdg ?? "500").trim();
        data = await runParityScanner(probe);
      } else {
        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: `Unknown tool: ${String(toolName)}` },
          },
          { status: 404 },
        );
      }

      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(data, null, 2),
            },
          ],
          structuredContent: data,
        },
      });
    } catch (err) {
      return NextResponse.json({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [
            {
              type: "text",
              text: err instanceof Error ? err.message : "Tool execution failed",
            },
          ],
        },
      });
    }
  }

  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Unsupported method: ${String(method)}` },
    },
    { status: 404 },
  );
}
