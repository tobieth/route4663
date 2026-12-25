import {
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  http,
  type Address,
  type EIP1193Provider,
} from "viem";
import {
  ROBINHOOD_CHAIN_ID,
  ROBINHOOD_EXPLORER_URL,
  ROBINHOOD_PUBLIC_RPC,
} from "./constants";

export const browserRpcUrl =
  process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL?.trim() || ROBINHOOD_PUBLIC_RPC;

export const robinhoodBrowserChain = defineChain({
  id: ROBINHOOD_CHAIN_ID,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [browserRpcUrl] },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: ROBINHOOD_EXPLORER_URL },
  },
});

export function getBrowserPublicClient() {
  return createPublicClient({
    chain: robinhoodBrowserChain,
    transport: http(browserRpcUrl, { timeout: 10_000, retryCount: 1 }),
  });
}

export function getInjectedProvider(): EIP1193Provider | null {
  if (typeof window === "undefined") return null;
  const eth = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
  return eth ?? null;
}

export function getBrowserWalletClient(provider: EIP1193Provider) {
  return createWalletClient({
    chain: robinhoodBrowserChain,
    transport: custom(provider),
  });
}

export const ROBINHOOD_CHAIN_HEX = `0x${ROBINHOOD_CHAIN_ID.toString(16)}`; // 0x1237

export async function switchOrAddRobinhoodChain(provider: EIP1193Provider): Promise<void> {
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: ROBINHOOD_CHAIN_HEX }],
    });
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? (err as { code?: number }).code
        : undefined;
    // 4902 = chain not added to wallet yet
    if (code === 4902) {
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: ROBINHOOD_CHAIN_HEX,
            chainName: "Robinhood Chain",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: [browserRpcUrl],
            blockExplorerUrls: [ROBINHOOD_EXPLORER_URL],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function formatShortAddress(address: Address | string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function humanizeWalletError(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const maybe = err as { shortMessage?: string; message?: string; code?: number };
    if (maybe.code === 4001) return "Transaction rejected in wallet.";
    if (maybe.shortMessage) return maybe.shortMessage;
    if (maybe.message) {
      if (maybe.message.toLowerCase().includes("user rejected")) {
        return "Transaction rejected in wallet.";
      }
      return maybe.message.slice(0, 140);
    }
  }
  return "Wallet transaction failed.";
}
