# Route4663 (`StockDex`)

**ERC-8056-aware Best-Fill Execution Router & Wall Street Parity Desk for Robinhood Chain (Chain ID `4663`).**

> **Phase 1 (Read-Only):** Zero wallet custody, zero mock quotes. Compares live on-chain Uniswap V3 pools (direct fee tiers + 2-hop routes via `WETH`/`USDG`) and optional `0x` RFQ quotes against Wall Street spot/pre-market/after-hours prices.

---

## Features Built in Phase 1
- **Best-Fill Execution Desk (`/`):** Live venue ranking across Uniswap V3 fee tiers (`0.01%`, `0.05%`, `0.30%`, `1.00%`), 2-hop routes, optional `0x` Permit2/RFQ, and transparent Phase 2 slots for Rialto propAMM & 1inch.
- **ERC-8056 Share-Accurate Quoting:** Reads `uiMultiplier()` on-chain for every stock token and lets users toggle between **Spend** mode and **Exact Shares** mode (`rawUnits * uiMultiplier / 1e18`).
- **Shareable Receipt Preview Card:** Displays best route, effective `$/share`, Wall Street parity delta, and savings vs. worst live venue with 1-click copy.
- **Parity Scanner (`/scanner`):** Scans `NVDA`, `TSLA`, `AAPL`, `AMZN`, `MSFT`, `GOOGL`, and `SPY` against Wall Street reference prices and ranks discounts first.
- **AI Agent MCP Console (`/mcp` & `/api/mcp`):** JSON-RPC 2.0 endpoint exposing `list_stock_tokens`, `get_token_multiplier`, `quote_best_fill`, and `scan_market_parity`.
- **Public Fee & Proof Ledger (`/fees`):** Transparent Phase 1/2 fee economics and verified Chain `4663` contract registry.

---

## Run Locally

```bash
cd route4663
cp .env.example .env.local   # optional: add custom RPC or ZEROEX_API_KEY
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables (`.env.example`)
| Variable | Default | Purpose |
|---|---|---|
| `ROBINHOOD_RPC_URL` | `https://rpc.mainnet.chain.robinhood.com` | Override rate-limited public RPC with Alchemy/Goldsky/GetBlock |
| `ZEROEX_API_KEY` | *(empty)* | Enables live signed `0x` RFQ/aggregator quotes on Chain `4663` |
| `ONEINCH_API_KEY` | *(empty)* | Reserved for Phase 2 1inch adapter |

## Verified Contracts (Robinhood Chain `4663`)
- **USDG:** `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168`
- **WETH:** `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73`
- **Uniswap V3 Factory:** `0x1f7d7550B1b028f7571E69A784071F0205FD2EfA`
- **Uniswap V3 QuoterV2:** `0x33e885eD0Ec9bF04EcfB19341582aADCb4c8A9E7`
- **Uniswap V3 SwapRouter02:** `0xcaf6c0d489b4b0870f032227d8db547848df5cb2`
- **Uniswap V4 PoolManager:** `0x8366a39cc670b4001a1121b8f6a443a643e40951`
- **Uniswap V4 Quoter:** `0x8dc178efb8111bb0973dd9d722ebeff267c98f94`
- **Chainlink Data Streams Verifier:** `0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7`
