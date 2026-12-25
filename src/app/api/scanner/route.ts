import { NextRequest, NextResponse } from "next/server";
import { runParityScanner } from "@/lib/quotes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const probeRaw = req.nextUrl.searchParams.get("probe")?.trim() || "500";
  const parsed = Number(probeRaw);
  const safeProbe =
    Number.isFinite(parsed) && parsed >= 10 && parsed <= 1_000_000
      ? String(parsed)
      : "500";

  const result = await runParityScanner(safeProbe);
  return NextResponse.json(result);
}
