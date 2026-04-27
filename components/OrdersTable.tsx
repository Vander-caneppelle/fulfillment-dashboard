import type { NotFulfilledOrder, SlaBucket } from "@/lib/queries";
import { ProcessorBadge } from "./ProcessorBadge";

const BUCKET_BADGE: Record<SlaBucket, { label: string; classes: string }> = {
  on_track: { label: "On track", classes: "bg-green-50 text-green-700 border-green-200" },
  above_business: { label: "Above business", classes: "bg-yellow-50 text-yellow-800 border-yellow-200" },
  high_risk: { label: "High risk", classes: "bg-orange-50 text-orange-700 border-orange-200" },
  refund_zone: { label: "Refund zone", classes: "bg-red-50 text-red-700 border-red-200" },
};

function formatAmount(cents: number | null, currency: string | null): string {
  if (cents == null) return "—";
  const value = cents / 100;
  const cur = (currency ?? "USD").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(value);
  } catch {
    return `${value.toFixed(2)} ${cur}`;
  }
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "2-digit" });
}

export function OrdersTable({ orders }: { orders: NotFulfilledOrder[] }) {
  if (orders.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-500">
        No unfulfilled orders match the current filters.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              <th className="px-6 py-3">Order</th>
              <th className="px-6 py-3">Merchant</th>
              <th className="px-6 py-3">Created</th>
              <th className="px-6 py-3 text-right">Days old</th>
              <th className="px-6 py-3">SLA</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Amount</th>
              <th className="px-6 py-3">Source</th>
              <th className="px-6 py-3">Processor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {orders.map((o) => {
              const bucket = BUCKET_BADGE[o.sla_bucket];
              return (
                <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{o.shopify_order_name ?? "—"}</div>
                    <div className="text-[11px] text-gray-400 font-mono mt-0.5">{o.order_id.slice(0, 16)}…</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{o.merchant_name}</div>
                    <div className="text-[11px] text-gray-400 font-mono mt-0.5">{o.merchant_id.slice(0, 16)}…</div>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{formatDate(o.created_at)}</td>
                  <td className="px-6 py-4 text-right font-mono text-gray-900">{o.days_old}d</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${bucket.classes}`}>
                      {bucket.label}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-gray-700 capitalize">{o.fulfillment_status.replace(/_/g, " ")}</div>
                    <div className="text-[11px] text-gray-400 capitalize">
                      {o.payment_status?.toLowerCase() ?? "—"} · {o.order_status ?? "—"}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-gray-900">
                    {formatAmount(o.amount_cents, o.currency)}
                  </td>
                  <td className="px-6 py-4 text-gray-600">{o.order_source ?? "—"}</td>
                  <td className="px-6 py-4">
                    <ProcessorBadge processor={o.processor} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
