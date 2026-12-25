"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Address } from "viem";
import { ROBINHOOD_CHAIN_ID } from "@/lib/constants";
import {
  getInjectedProvider,
  humanizeWalletError,
  switchOrAddRobinhoodChain,
} from "@/lib/wallet";

interface WalletContextValue {
  address: Address | null;
  chainId: number | null;
  isConnected: boolean;
  isCorrectChain: boolean;
  connecting: boolean;
  walletError: string | null;
  hasInjectedWallet: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchChain: () => Promise<void>;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [hasInjectedWallet, setHasInjectedWallet] = useState(false);

  useEffect(() => {
    const provider = getInjectedProvider();
    setHasInjectedWallet(Boolean(provider));
    if (!provider) return;

    // Passive session restore (no popup)
    provider
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const list = accounts as string[];
        if (list?.[0]) setAddress(list[0] as Address);
      })
      .catch(() => {});

    provider
      .request({ method: "eth_chainId" })
      .then((hex) => {
        if (typeof hex === "string") setChainId(parseInt(hex, 16));
      })
      .catch(() => {});

    const onAccountsChanged = (accounts: unknown) => {
      const list = accounts as string[];
      setAddress(list?.[0] ? (list[0] as Address) : null);
    };

    const onChainChanged = (hex: unknown) => {
      if (typeof hex === "string") setChainId(parseInt(hex, 16));
    };

    const ev = provider as unknown as {
      on?: (event: string, cb: (arg: unknown) => void) => void;
      removeListener?: (event: string, cb: (arg: unknown) => void) => void;
    };

    ev.on?.("accountsChanged", onAccountsChanged);
    ev.on?.("chainChanged", onChainChanged);

    return () => {
      ev.removeListener?.("accountsChanged", onAccountsChanged);
      ev.removeListener?.("chainChanged", onChainChanged);
    };
  }, []);

  const connect = useCallback(async () => {
    const provider = getInjectedProvider();
    if (!provider) {
      setWalletError("No EVM wallet detected. Install MetaMask, Rabby, or Coinbase Wallet.");
      return;
    }

    setConnecting(true);
    setWalletError(null);
    try {
      const accounts = (await provider.request({
        method: "eth_requestAccounts",
      })) as string[];
      if (accounts?.[0]) {
        setAddress(accounts[0] as Address);
      }
      const hex = (await provider.request({ method: "eth_chainId" })) as string;
      const currentChain = parseInt(hex, 16);
      setChainId(currentChain);
      if (currentChain !== ROBINHOOD_CHAIN_ID) {
        await switchOrAddRobinhoodChain(provider);
        setChainId(ROBINHOOD_CHAIN_ID);
      }
    } catch (err) {
      setWalletError(humanizeWalletError(err));
    } finally {
      setConnecting(false);
    }
  }, []);

  const switchChain = useCallback(async () => {
    const provider = getInjectedProvider();
    if (!provider) return;
    setWalletError(null);
    try {
      await switchOrAddRobinhoodChain(provider);
      setChainId(ROBINHOOD_CHAIN_ID);
    } catch (err) {
      setWalletError(humanizeWalletError(err));
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setWalletError(null);
  }, []);

  const clearError = useCallback(() => setWalletError(null), []);

  return (
    <WalletContext.Provider
      value={{
        address,
        chainId,
        isConnected: Boolean(address),
        isCorrectChain: chainId === ROBINHOOD_CHAIN_ID,
        connecting,
        walletError,
        hasInjectedWallet,
        connect,
        disconnect,
        switchChain,
        clearError,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWallet must be used inside <WalletProvider>");
  }
  return ctx;
}
