import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FAFAFC",
        surface: "#FFFFFF",
        bento: "#F2F4F8",
        "surface-elevated": "#F8FAFC",
        border: "#E2E8F0",
        "border-strong": "#CBD5E1",
        ink: "#0B0E14",
        "ink-secondary": "#475569",
        muted: "#64748B",
        dim: "#94A3B8",
        emerald: {
          signal: "#10B981",
          strong: "#059669",
          dark: "#065F46",
          soft: "#D1FAE5",
        },
        cyan: {
          signal: "#06B6D4",
          soft: "#CFFAFE",
        },
        indigo: {
          signal: "#6366F1",
          strong: "#4F46E5",
          soft: "#E0E7FF",
        },
        amber: {
          signal: "#D97706",
          soft: "#FEF3C7",
        },
        rose: {
          signal: "#E5484D",
          soft: "#FEE2E2",
        },
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        pill: "0 1px 2px rgba(15, 23, 42, 0.05)",
        card: "0 16px 40px -24px rgba(15, 23, 42, 0.14), 0 1px 3px rgba(15, 23, 42, 0.04)",
        float: "0 24px 60px -24px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
