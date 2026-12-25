# Route4663 (`StockDex`)

**ERC-8056-aware Non-Custodial Best-Fill Execution Router & Wall Street Parity Desk for Robinhood Chain (Chain ID `4663`).**

---

## What's Included (Phase 1 + Phase 2 User-Ready)
* **Light-Mode Terminal + 3D Isometric Vectors:** Crisp `#FAFAFC` white canvas, elevated cards, `Plus Jakarta Sans` + `JetBrains Mono`, and custom animated 3D isometric routing graphics.
* **Best-Fill Execution Desk (`/`):**
  * Live comparison across **Uniswap V3 direct tiers** (`0.01%`, `0.05%`, `0.30%`, `1%`), **2-hop `WETH`/`USDG` routes**, **atomic split-order optimization** (`70/30`, `60/40`, `50/50`), and optional **`0x` Permit2/RFQ** quotes.
  * On-chain **ERC-8056 `uiMultiplier()`** normalization (`NVDA`, `TSLA`, `AAPL`, `AMZN`, `MSFT`, `GOOGL`, `SPY`, plus custom pasted `0x…` addresses).
  * **Spend** and **Exact Shares** (exact-output) modes with slippage (`0.25%` / `0.50%` / `1.00%`) and deadline (`2m` / `5m` / `15m`) controls.
  * **Wallet Connect & Live Non-Custodial Swaps:** Works with MetaMask, Rabby, Coinbase Wallet, and other EIP-1193 wallets — auto-adds/switches to **Robinhood Chain (`4663`)**, reads live balances (`50%` / `MAX`), handles ERC-20 `approve → swap → waitForTransactionReceipt`, displays confirmed **Blockscout receipt cards**, and saves recent trades locally.
  * **Dual Execution Mode:** Runs immediately via canonical Uniswap V3 **`SwapRouter02`** (`0%` Route4663 fee) when `NEXT_PUBLIC_ROUTE4663_ROUTER` is empty, and upgrades automatically to **`Route4663.sol`** (capped router fee, atomic splits, allowlisted RFQ execution) once deployed.
* **Parity Scanner (`/scanner`):** Live Wall Street spot / extended-hours comparison across all 7 verified stock tokens.
* **AI Agent MCP Console (`/mcp` & `/api/mcp`):** JSON-RPC 2.0 endpoint (`list_stock_tokens`, `get_token_multiplier`, `quote_best_fill`, `scan_market_parity`).
* **On-Chain Fee & Proof Ledger (`/fees` & `/api/fees`):** Reads `feeBps()`, `MAX_FEE_BPS()`, `totalSwaps()`, `totalFeesByToken()`, and `totalVolumeInByToken()` straight from `Route4663.sol`.
* **Smart Contracts & CI (`contracts/` + `.github/workflows/ci.yml`):**
  * `contracts/src/Route4663.sol` — zero-resting-custody router with immutable `MAX_FEE_BPS = 15` (0.15%), `Ownable2Step`, `nonReentrant`, `paused`, allowlisted external aggregator targets, atomic split legs, and exact-output refunds.
  * `contracts/test/Route4663.t.sol` — unit & fuzz tests (runs automatically on GitHub Actions CI).
  * `contracts/script/Deploy.s.sol` — one-command Foundry deployment script for `4663` & `46630`.

---

## Run Locally

```bash
copy .env.example .env.local   # optional: RPC override, deployed router, ZEROEX_API_KEY
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploy `Route4663.sol` (Optional — Enables Router Fee Capture & Splits)

```bash
cd contracts
OWNER_ADDRESS=0xYourMultisigOrWallet \
FEE_RECIPIENT=0xYourTreasury \
INITIAL_FEE_BPS=10 \
forge script script/Deploy.s.sol:DeployRoute4663 \
  --rpc-url robinhood --private-key $DEPLOYER_PK --broadcast --verify
```

Then set `NEXT_PUBLIC_ROUTE4663_ROUTER=0xDeployedAddress` in `.env.local` / Vercel and redeploy.

## Deploy Frontend to Vercel

1. Import **`tobieth/route4663`** on [vercel.com/new](https://vercel.com/new).
2. Add optional environment variables (`ROBINHOOD_RPC_URL`, `NEXT_PUBLIC_ROBINHOOD_RPC_URL`, `NEXT_PUBLIC_ROUTE4663_ROUTER`, `ZEROEX_API_KEY`).
3. Deploy — `vercel.json` is already configured.

## Verified Contracts (Robinhood Chain `4663`)
* **USDG:** `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168`
* **WETH:** `0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73`
* **Uniswap V3 Factory:** `0x1f7d7550B1b028f7571E69A784071F0205FD2EfA`
* **Uniswap V3 QuoterV2:** `0x33e885eD0Ec9bF04EcfB19341582aADCb4c8A9E7`
* **Uniswap V3 SwapRouter02:** `0xcaf6c0d489b4b0870f032227d8db547848df5cb2`
* **Uniswap V4 PoolManager:** `0x8366a39cc670b4001a1121b8f6a443a643e40951`
* **Uniswap V4 Quoter:** `0x8dc178efb8111bb0973dd9d722ebeff267c98f94`
* **Chainlink Data Streams Verifier:** `0xcE73c8ad08CBDEaCa6078BF0627C8fe0a9a536E7`
