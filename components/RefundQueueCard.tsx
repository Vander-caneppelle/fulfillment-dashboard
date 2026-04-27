import Link from "next/link";
import type { RefundQueueSummary } from "@/lib/queries";

export function RefundQueueCard({
  summary,
  href,
  active,
}: {
  summary: RefundQueueSummary;
  href: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col transition cursor-pointer hover:shadow-md hover:-translate-y-0.5 ${
        active ? "border-transparent ring-2 ring-red-500 ring-offset-2" : "border-red-100"
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-red-600">
            Will be refunded next run
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            Passes all auto-refund criteria
          </div>
        </div>
        <span className="bg-red-50 text-red-700 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full">
          {active ? "Active" : "Auto"}
        </span>
      </div>

      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-4xl font-bold text-gray-900">{summary.count}</span>
        <span className="text-xs text-gray-500">order{summary.count === 1 ? "" : "s"}</span>
      </div>

      {summary.count > 0 && summary.top_merchants.length > 0 && (
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
            Top merchants
          </div>
          <div className="space-y-1">
            {summary.top_merchants.slice(0, 3).map((m) => (
              <div key={m.merchant_name} className="flex justify-between text-xs">
                <span className="text-gray-700 truncate pr-2">{m.merchant_name}</span>
                <span className="font-mono text-gray-500">{m.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {summary.count === 0 && (
        <div className="text-xs text-gray-500 mt-2">Nothing in the queue right now.</div>
      )}
    </Link>
  );
}
