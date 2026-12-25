import { Suspense } from "react";
import { SwapDesk } from "@/components/SwapDesk";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border bg-surface p-12 text-center font-mono text-xs text-muted">
          Loading Route4663 Execution Desk…
        </div>
      }
    >
      <SwapDesk />
    </Suspense>
  );
}
