"use client";

import { useState } from "react";

/** Crisp 3D isometric voxel brand mark */
export function Route4663CubeLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top diamond face (Emerald -> Cyan) */}
      <defs>
        <linearGradient id="r4663Top" x1="8" y1="6" x2="32" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id="r4663Right" x1="20" y1="18" x2="34" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0B0E14" />
        </linearGradient>
      </defs>
      <path d="M20 4L34 12L20 20L6 12L20 4Z" fill="url(#r4663Top)" />
      {/* Left face (Dark Obsidian) */}
      <path d="M6 12L20 20V36L6 28V12Z" fill="#0B0E14" />
      {/* Right face (Indigo -> Obsidian) */}
      <path d="M20 20L34 12V28L20 36V20Z" fill="url(#r4663Right)" />
      {/* Crisp isometric highlight edge */}
      <path d="M20 4L34 12L20 20L6 12L20 4Z" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="0.9" />
      <path d="M20 20V36" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="0.8" />
    </svg>
  );
}

/** Reusable isometric cube primitive */
function IsoCube({
  x,
  y,
  s = 22,
  h = 22,
  top,
  left,
  right,
  stroke,
  opacity = 1,
}: {
  x: number;
  y: number;
  s?: number;
  h?: number;
  top: string;
  left: string;
  right: string;
  stroke?: string;
  opacity?: number;
}) {
  const dx = s * 0.866;
  const dy = s * 0.5;
  return (
    <g opacity={opacity}>
      <polygon
        points={`${x},${y - dy} ${x + dx},${y} ${x},${y + dy} ${x - dx},${y}`}
        fill={top}
        stroke={stroke}
        strokeWidth={stroke ? 1 : 0}
      />
      <polygon
        points={`${x - dx},${y} ${x},${y + dy} ${x},${y + dy + h} ${x - dx},${y + h}`}
        fill={left}
        stroke={stroke}
        strokeWidth={stroke ? 1 : 0}
      />
      <polygon
        points={`${x + dx},${y} ${x},${y + dy} ${x},${y + dy + h} ${x + dx},${y + h}`}
        fill={right}
        stroke={stroke}
        strokeWidth={stroke ? 1 : 0}
      />
    </g>
  );
}

/** Showstopper Hero 3D Isometric Routing Matrix */
export function HeroRouter3D() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] select-none">
      {/* Soft ambient light glow behind 3D vectors */}
      <div
        className="pointer-events-none absolute inset-6 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 55% 42%, rgba(6,182,212,0.22), rgba(99,102,241,0.16) 45%, rgba(16,185,129,0.10) 75%, transparent 100%)",
        }}
      />

      <svg
        viewBox="0 0 540 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative h-auto w-full overflow-visible"
        role="img"
        aria-label="3D isometric diagram showing Route4663 routing quotes from multiple Chain 4663 venues into the single best fill"
      >
        <defs>
          <linearGradient id="heroPrismTop" x1="210" y1="120" x2="330" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="52%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="heroPrismLeft" x1="210" y1="180" x2="270" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0B0E14" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id="heroPrismRight" x1="270" y1="180" x2="330" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="streamEmerald" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="streamIndigo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <filter id="softDrop" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
        </defs>

        {/* Base Isometric Reference Plane */}
        <g opacity="0.9">
          <polygon
            points="270,224 472,318 270,404 68,318"
            fill="#F2F4F8"
            stroke="#E2E8F0"
            strokeWidth="1.2"
          />
          {/* Subtle inner isometric grid lines */}
          <path
            d="M170 271L370 361 M120 294L320 384 M220 247L420 338 M370 271L170 361 M420 294L220 384 M320 247L120 338"
            stroke="#CBD5E1"
            strokeOpacity="0.45"
            strokeWidth="0.9"
            strokeDasharray="4 4"
          />
        </g>

        {/* Soft ambient shadow under central prism */}
        <ellipse
          cx="270"
          cy="318"
          rx="66"
          ry="28"
          fill="#0F172A"
          opacity="0.10"
          filter="url(#softDrop)"
        />

        {/* Mirror/shadow pedestals directly under outer venue cubes */}
        <IsoCube x={112} y={292} s={26} h={10} top="#E2E8F0" left="#CBD5E1" right="#94A3B8" opacity={0.55} />
        <IsoCube x={426} y={292} s={26} h={10} top="#E2E8F0" left="#CBD5E1" right="#94A3B8" opacity={0.55} />
        <IsoCube x={176} y={338} s={22} h={8} top="#E2E8F0" left="#CBD5E1" right="#94A3B8" opacity={0.45} />
        <IsoCube x={364} y={338} s={22} h={8} top="#E2E8F0" left="#CBD5E1" right="#94A3B8" opacity={0.45} />

        {/* Animated Dashed Route Streams converging into Central Best-Fill Prism */}
        <path
          d="M126 176 C175 190, 195 196, 224 202"
          stroke="url(#streamEmerald)"
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />
        <path
          d="M412 174 C364 190, 344 196, 316 202"
          stroke="url(#streamIndigo)"
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />
        <path
          d="M180 264 C205 248, 222 238, 240 228"
          stroke="#06B6D4"
          strokeWidth="1.8"
          strokeDasharray="5 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />
        <path
          d="M362 264 C336 248, 318 238, 300 228"
          stroke="#6366F1"
          strokeWidth="1.8"
          strokeDasharray="5 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />

        {/* Upper-Left Venue Cluster: Uniswap V3 (Dark Obsidian) */}
        <g className="animate-float-mid">
          <IsoCube x={112} y={142} s={30} h={34} top="#1E293B" left="#0B0E14" right="#334155" stroke="#475569" />
          <IsoCube x={112} y={118} s={15} h={16} top="#10B981" left="#059669" right="#065F46" />
          {/* Micro floating pixel */}
          <IsoCube x={82} y={102} s={8} h={8} top="#67E8F9" left="#06B6D4" right="#0E7490" />
          {/* Clean floating label */}
          <g transform="translate(54, 64)">
            <rect width="106" height="24" rx="12" fill="#FFFFFF" stroke="#E2E8F0" />
            <circle cx="14" cy="12" r="3.5" fill="#10B981" />
            <text x="24" y="15.5" fill="#0B0E14" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              Uni V3 0.05%
            </text>
          </g>
        </g>

        {/* Upper-Right Venue Cluster: 0x RFQ (Crisp White + Indigo) */}
        <g className="animate-float-alt">
          <IsoCube x={426} y={140} s={30} h={34} top="#FFFFFF" left="#E2E8F0" right="#CBD5E1" stroke="#CBD5E1" />
          <IsoCube x={426} y={116} s={15} h={16} top="#818CF8" left="#6366F1" right="#4338CA" />
          <IsoCube x={460} y={98} s={8} h={8} top="#A5B4FC" left="#6366F1" right="#3730A3" />
          <g transform="translate(382, 64)">
            <rect width="92" height="24" rx="12" fill="#FFFFFF" stroke="#E2E8F0" />
            <circle cx="14" cy="12" r="3.5" fill="#6366F1" />
            <text x="24" y="15.5" fill="#0B0E14" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              0x / RFQ
            </text>
          </g>
        </g>

        {/* Lower-Left Venue Cube: 2-Hop WETH */}
        <g className="animate-float-slow">
          <IsoCube x={176} y={248} s={22} h={22} top="#FFFFFF" left="#E2E8F0" right="#94A3B8" stroke="#CBD5E1" />
          <IsoCube x={176} y={230} s={10} h={10} top="#67E8F9" left="#06B6D4" right="#0891B2" />
        </g>

        {/* Lower-Right Venue Cube: Rialto PropAMM */}
        <g className="animate-float-mid">
          <IsoCube x={364} y={248} s={22} h={22} top="#1E293B" left="#0B0E14" right="#334155" stroke="#475569" />
          <IsoCube x={364} y={230} s={10} h={10} top="#CBD5E1" left="#64748B" right="#334155" />
        </g>

        {/* Central Elevated Hero Cube: BEST-FILL PRISM */}
        <g className="animate-float-slow">
          {/* Top floating crown ring */}
          <polygon
            points="270,112 318,139 270,166 222,139"
            fill="none"
            stroke="#10B981"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          {/* Main prism block */}
          <IsoCube
            x={270}
            y={184}
            s={52}
            h={58}
            top="url(#heroPrismTop)"
            left="url(#heroPrismLeft)"
            right="url(#heroPrismRight)"
            stroke="rgba(255,255,255,0.35)"
          />
          {/* Floating white diamond cap above prism */}
          <IsoCube x={270} y={136} s={20} h={14} top="#FFFFFF" left="#E0E7FF" right="#CFFAFE" stroke="#CBD5E1" />

          {/* Tiny orbital accent cubes */}
          <IsoCube x={208} y={120} s={9} h={9} top="#34D399" left="#10B981" right="#047857" />
          <IsoCube x={338} y={108} s={7} h={7} top="#22D3EE" left="#06B6D4" right="#0E7490" />

          {/* Pill badge floating above center */}
          <g transform="translate(206, 62)">
            <rect width="128" height="28" rx="14" fill="#0B0E14" />
            <circle cx="16" cy="14" r="4" fill="#10B981" />
            <text x="27" y="17.5" fill="#FFFFFF" fontSize="10.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
              BEST FILL · 4663
            </text>
          </g>
        </g>

        {/* Bottom corner micro badges on the base plate */}
        <g transform="translate(106, 366)">
          <rect width="108" height="22" rx="11" fill="#FFFFFF" stroke="#E2E8F0" />
          <text x="12" y="14.5" fill="#475569" fontSize="9.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
            uiMultiplier() ✓
          </text>
        </g>
        <g transform="translate(334, 366)">
          <rect width="104" height="22" rx="11" fill="#D1FAE5" stroke="#A7F3D0" />
          <text x="12" y="14.5" fill="#065F46" fontSize="9.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
            Wall St Parity
          </text>
        </g>
      </svg>
    </div>
  );
}

const STACK_LAYERS = [
  {
    id: "01",
    title: "Wall St Reference Feed",
    subtitle: "Regular, pre-market & after-hours equity parity checked live.",
    tag: "LIVE",
  },
  {
    id: "02",
    title: "ERC-8056 Multiplier Layer",
    subtitle: "Reads on-chain uiMultiplier() so stock splits & dividends never skew raw DEX pricing.",
    tag: "ON-CHAIN",
  },
  {
    id: "03",
    title: "Parallel Venue Quoter",
    subtitle: "Simulates Uniswap V3 fee tiers, 2-hop WETH paths & optional 0x RFQ in one sweep.",
    tag: "MULTI-HOP",
  },
  {
    id: "04",
    title: "Route4663 Non-Custodial Router",
    subtitle: "Phase 2 Foundry contract with allowlisted venues, exact minOut & hard-capped MAX_FEE_BPS.",
    tag: "PHASE 2",
  },
];

/** Interactive 4-Layer Isometric Diamond Architecture Stack */
export function VenueStack3D() {
  const [activeIdx, setActiveIdx] = useState(1);

  return (
    <div className="grid items-center gap-8 rounded-3xl border border-border bg-surface p-6 shadow-card sm:p-8 lg:grid-cols-12">
      {/* Left Interactive Accordion List */}
      <div className="space-y-2 lg:col-span-6">
        <div className="mb-4">
          <span className="inline-flex items-center rounded-full border border-border bg-bento px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
            How Route4663 Works
          </span>
          <h3 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
            Four layers between your click and the <span className="r4663-hl">best fill.</span>
          </h3>
        </div>

        {STACK_LAYERS.map((layer, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={layer.id}
              onClick={() => setActiveIdx(idx)}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                isActive
                  ? "border-ink bg-ink text-white shadow-float"
                  : "border-border bg-canvas text-ink hover:border-border-strong hover:bg-surface"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isActive ? "text-emerald-signal" : "text-dim"
                    }`}
                  >
                    {layer.id}
                  </span>
                  <span className="text-sm font-semibold">{layer.title}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold tracking-wider ${
                    isActive
                      ? "bg-white/15 text-emerald-soft"
                      : "border border-border bg-surface text-muted"
                  }`}
                >
                  {layer.tag}
                </span>
              </div>
              {isActive && (
                <p className="mt-2 pl-7 text-xs leading-relaxed text-slate-300">
                  {layer.subtitle}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Right Isometric 4-Plate 3D Stack */}
      <div className="flex items-center justify-center rounded-2xl border border-border bg-bento/70 p-6 lg:col-span-6">
        <svg
          viewBox="0 0 430 290"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-auto w-full max-w-[420px]"
          aria-label="4-layer isometric routing stack"
        >
          <defs>
            <linearGradient id="activeEdgeL" x1="36" y1="0" x2="152" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="activeEdgeR" x1="152" y1="0" x2="268" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>

          {[3, 2, 1, 0].map((layerIdx) => {
            const isActive = layerIdx === activeIdx;
            const yBase = 74 + layerIdx * 50 + (isActive ? -6 : 0);
            const h = isActive ? 16 : 9;
            const cx = 152;
            const rx = 112;
            const ry = 40;
            const rightCornerX = cx + rx;
            const labelX = 296;
            return (
              <g
                key={layerIdx}
                className="cursor-pointer transition-all duration-300"
                onClick={() => setActiveIdx(layerIdx)}
              >
                {/* Top face */}
                <polygon
                  points={`${cx},${yBase - ry} ${rightCornerX},${yBase} ${cx},${yBase + ry} ${cx - rx},${yBase}`}
                  fill={isActive ? "#0B0E14" : "#FFFFFF"}
                  stroke={isActive ? "#0B0E14" : "#CBD5E1"}
                  strokeWidth="1.2"
                />
                {/* Left extruded edge */}
                <polygon
                  points={`${cx - rx},${yBase} ${cx},${yBase + ry} ${cx},${yBase + ry + h} ${cx - rx},${yBase + h}`}
                  fill={isActive ? "url(#activeEdgeL)" : "#E2E8F0"}
                  stroke={isActive ? "none" : "#CBD5E1"}
                  strokeWidth="0.8"
                />
                {/* Right extruded edge */}
                <polygon
                  points={`${rightCornerX},${yBase} ${cx},${yBase + ry} ${cx},${yBase + ry + h} ${rightCornerX},${yBase + h}`}
                  fill={isActive ? "url(#activeEdgeR)" : "#CBD5E1"}
                  stroke={isActive ? "none" : "#94A3B8"}
                  strokeWidth="0.8"
                />
                {/* Crisp subtle center dot on active slab */}
                {isActive && (
                  <polygon
                    points={`${cx},${yBase - 9} ${cx + 22},${yBase} ${cx},${yBase + 9} ${cx - 22},${yBase}`}
                    fill="#10B981"
                    opacity="0.22"
                    stroke="#10B981"
                    strokeWidth="1"
                  />
                )}
                {/* Right-side leader line + unoccluded pill label */}
                <line
                  x1={rightCornerX + 4}
                  y1={yBase + h / 2}
                  x2={labelX - 4}
                  y2={yBase + h / 2}
                  stroke={isActive ? "#10B981" : "#CBD5E1"}
                  strokeWidth={isActive ? "1.6" : "1"}
                  strokeDasharray={isActive ? "none" : "3 3"}
                />
                <circle
                  cx={rightCornerX + 4}
                  cy={yBase + h / 2}
                  r={isActive ? 3 : 2}
                  fill={isActive ? "#10B981" : "#94A3B8"}
                />
                <g transform={`translate(${labelX}, ${yBase + h / 2 - 12})`}>
                  <rect
                    width="118"
                    height="24"
                    rx="12"
                    fill={isActive ? "#0B0E14" : "#FFFFFF"}
                    stroke={isActive ? "#0B0E14" : "#CBD5E1"}
                    strokeWidth="1"
                  />
                  <text
                    x="12"
                    y="15.5"
                    fill={isActive ? "#10B981" : "#64748B"}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {STACK_LAYERS[layerIdx].id}
                  </text>
                  <text
                    x="32"
                    y="15.5"
                    fill={isActive ? "#FFFFFF" : "#334155"}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {STACK_LAYERS[layerIdx].tag}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/** Compact floating 3D prism accent for receipt card & empty states */
export function ReceiptPrism3D({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="rcTop" x1="12" y1="8" x2="52" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="50%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <g className="animate-float-mid">
        <IsoCube x={32} y={24} s={20} h={22} top="url(#rcTop)" left="#0B0E14" right="#4338CA" />
        <IsoCube x={48} y={12} s={5} h={5} top="#67E8F9" left="#06B6D4" right="#0891B2" />
      </g>
    </svg>
  );
}
