import { Suspense } from "react";
import { StatCard } from "@/components/StatCard";
import { Filters } from "@/components/Filters";
import { OrdersTable } from "@/components/OrdersTable";
import { ProcessorPanel } from "@/components/ProcessorPanel";
import { RefundQueueCard } from "@/components/RefundQueueCard";
import {
  getNotFulfilledOrders,
  getRefundQueueOrders,
  getSummary,
  getMerchantsWithPending,
  getProcessorBreakdown,
  getRefundQueueSummary,
  type SlaBucket,
  type Processor,
} from "@/lib/queries";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = {
  q?: string;
  merchant?: string;
  bucket?: string;
  processor?: string;
  refund_queue?: string;
};

// Build a URL that preserves search/merchant filters but flips the requested
// dimension. If the same value is already active, return "/" so a second click
// clears the filter (toggle behavior).
function buildHref(
  current: SearchParams,
  patch: Partial<SearchParams>,
  isActive: boolean
): string {
  const next = new URLSearchParams();
  if (current.q) next.set("q", current.q);
  if (current.merchant) next.set("merchant", current.merchant);

  if (!isActive) {
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
    }
  }
  const qs = next.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const bucket = (sp.bucket as SlaBucket | undefined) ?? "all";
  const processor = (sp.processor as Processor | undefined) ?? "all";
  const refundQueueActive = sp.refund_queue === "true";

  const [summary, merchants, processorBreakdown, refundQueue, orders] = await Promise.all([
    getSummary(),
    getMerchantsWithPending(),
    getProcessorBreakdown(),
    getRefundQueueSummary(),
    refundQueueActive
      ? getRefundQueueOrders({ search: sp.q, merchantId: sp.merchant })
      : getNotFulfilledOrders({
          search: sp.q,
          merchantId: sp.merchant,
          bucket,
          processor,
        }),
  ]);

  const slaHref = (b: SlaBucket) =>
    buildHref(sp, { bucket: b }, bucket === b && !refundQueueActive);

  const processorHref = (p: Processor) =>
    buildHref(
      sp,
      { bucket: "refund_zone", processor: p },
      processor === p && bucket === "refund_zone" && !refundQueueActive
    );

  const refundQueueHref = buildHref(sp, { refund_queue: "true" }, refundQueueActive);

  return (
    <main className="max-w-[1400px] mx-auto px-6 py-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fulfillment Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">
            Paid orders awaiting fulfillment · live from production
          </p>
        </div>
        <div className="text-xs text-gray-400">
          Updated {new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard
          label="Total"
          value={summary.total}
          subtitle="Paid · awaiting fulfillment"
          tone="neutral"
          badgeText="Live"
          icon={<IconBox />}
        />
        <StatCard
          label="On track"
          value={summary.on_track}
          subtitle="≤ 7 days"
          tone="green"
          badgeText="OK"
          icon={<IconCheck />}
          href={slaHref("on_track")}
          active={bucket === "on_track" && !refundQueueActive}
        />
        <StatCard
          label="Above business"
          value={summary.above_business}
          subtitle="7–10 days"
          tone="yellow"
          badgeText="Watch"
          icon={<IconClock />}
          href={slaHref("above_business")}
          active={bucket === "above_business" && !refundQueueActive}
        />
        <StatCard
          label="High risk"
          value={summary.high_risk}
          subtitle="10–12 days"
          tone="orange"
          badgeText="Action"
          icon={<IconAlert />}
          href={slaHref("high_risk")}
          active={bucket === "high_risk" && !refundQueueActive}
        />
        <StatCard
          label="Refund zone"
          value={summary.refund_zone}
          subtitle="> 12 days"
          tone="red"
          badgeText="Critical"
          icon={<IconRefund />}
          href={slaHref("refund_zone")}
          active={bucket === "refund_zone" && processor === "all" && !refundQueueActive}
        />
      </section>

      <section className="mb-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ProcessorPanel
            breakdown={processorBreakdown}
            hrefFor={processorHref}
            activeProcessor={
              !refundQueueActive && bucket === "refund_zone" && processor !== "all"
                ? (processor as Processor)
                : undefined
            }
          />
        </div>
        <div className="lg:col-span-1">
          <RefundQueueCard
            summary={refundQueue}
            href={refundQueueHref}
            active={refundQueueActive}
          />
        </div>
      </section>

      <section className="mb-4">
        <Suspense>
          <Filters merchants={merchants} />
        </Suspense>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="text-sm text-gray-600">
            Showing <span className="font-semibold text-gray-900">{orders.length}</span>{" "}
            order{orders.length === 1 ? "" : "s"}
            {refundQueueActive && (
              <span className="ml-2 text-red-600 font-medium">
                · Auto-refund queue (next cron run)
              </span>
            )}
          </div>
        </div>
        <OrdersTable orders={orders} />
      </section>
    </main>
  );
}

function IconBox() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0v10l-8 4m8-14L12 11M4 7v10l8 4M4 7l8 4m0 0v10" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}
function IconClock() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
function IconAlert() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
    </svg>
  );
}
function IconRefund() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h13a4 4 0 014 4v0a4 4 0 01-4 4H7m-4-8l4-4m-4 4l4 4" />
    </svg>
  );
}
