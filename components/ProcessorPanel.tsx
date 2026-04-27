import Link from "next/link";
import type { ProcessorBreakdown, Processor } from "@/lib/queries";
import { processorLabel } from "./ProcessorBadge";

const ALL_PROCESSORS: Processor[] = ["stripe_gcc", "stripe_us", "tabby", "tamara", "paymob", "other"];

const TONE: Record<Processor, { dot: string; ring: string }> = {
  stripe_gcc: { dot: "bg-indigo-500", ring: "ring-indigo-500" },
  stripe_us:  { dot: "bg-rose-500",   ring: "ring-rose-500" },
  tabby:      { dot: "bg-purple-500", ring: "ring-purple-500" },
  tamara:     { dot: "bg-amber-500",  ring: "ring-amber-500" },
  paymob:     { dot: "bg-sky-500",    ring: "ring-sky-500" },
  other:      { dot: "bg-gray-400",   ring: "ring-gray-400" },
};

export function ProcessorPanel({
  breakdown,
  hrefFor,
  activeProcessor,
}: {
  breakdown: ProcessorBreakdown[];
  hrefFor: (p: Processor) => string;
  activeProcessor?: Processor;
}) {
  const map = new Map(breakdown.map((b) => [b.processor, b]));
  const present = ALL_PROCESSORS.filter((p) => map.has(p));
  const refundTotal = breakdown.reduce((sum, b) => sum + b.refund_zone, 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-baseline justify-between mb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Refund zone breakdown by payment processor
          </div>
          <div className="text-xs text-gray-400 mt-0.5">
            {refundTotal} order{refundTotal === 1 ? "" : "s"} &gt; 12 days · click a chip to filter
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {present.map((p) => {
          const b = map.get(p)!;
          const pct = refundTotal > 0 ? Math.round((b.refund_zone / refundTotal) * 100) : 0;
          const isActive = activeProcessor === p;
          const tone = TONE[p];
          return (
            <Link
              key={p}
              href={hrefFor(p)}
              prefetch={false}
              className={`border rounded-lg p-3 bg-gray-50/50 transition cursor-pointer hover:bg-gray-100/70 hover:shadow-sm ${
                isActive ? `border-transparent ring-2 ${tone.ring} ring-offset-1 bg-white` : "border-gray-100"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`w-2 h-2 rounded-full ${tone.dot}`} />
                <span className="text-xs font-semibold text-gray-700">{processorLabel(p)}</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-gray-900">{b.refund_zone}</span>
                <span className="text-[11px] text-gray-400">in refund zone</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">
                {pct}% · {b.total} total
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
