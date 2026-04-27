"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Merchant = { id: string; name: string; count: number };
type Bucket = "all" | "on_track" | "above_business" | "high_risk" | "refund_zone";
type Proc = "all" | "stripe_gcc" | "stripe_us" | "tabby" | "tamara" | "paymob" | "other";

const BUCKET_LABELS: Record<Bucket, string> = {
  all: "All buckets",
  on_track: "On track (≤7d)",
  above_business: "Above business (7–10d)",
  high_risk: "High risk (10–12d)",
  refund_zone: "Refund zone (>12d)",
};

const PROC_LABELS: Record<Proc, string> = {
  all: "All processors",
  stripe_gcc: "Stripe GCC",
  stripe_us: "Stripe US",
  tabby: "Tabby",
  tamara: "Tamara",
  paymob: "Paymob",
  other: "Other",
};

export function Filters({ merchants }: { merchants: Merchant[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const search = searchParams.get("q") ?? "";
  const merchantId = searchParams.get("merchant") ?? "";
  const bucket = (searchParams.get("bucket") ?? "all") as Bucket;
  const processor = (searchParams.get("processor") ?? "all") as Proc;

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    startTransition(() => router.replace(`/?${next.toString()}`));
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    update({ q: String(formData.get("q") ?? "") });
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-wrap gap-3 items-center">
      <form onSubmit={onSubmit} className="flex-1 min-w-[280px]">
        <div className="relative">
          <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
          </svg>
          <input
            type="text"
            name="q"
            defaultValue={search}
            placeholder="Search by order #, merchant or order id..."
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </form>

      <select
        value={merchantId}
        onChange={(e) => update({ merchant: e.target.value })}
        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <option value="">All merchants</option>
        {merchants.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.count})
          </option>
        ))}
      </select>

      <select
        value={bucket}
        onChange={(e) => update({ bucket: e.target.value === "all" ? "" : e.target.value })}
        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {(Object.keys(BUCKET_LABELS) as Bucket[]).map((b) => (
          <option key={b} value={b}>
            {BUCKET_LABELS[b]}
          </option>
        ))}
      </select>

      <select
        value={processor}
        onChange={(e) => update({ processor: e.target.value === "all" ? "" : e.target.value })}
        className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {(Object.keys(PROC_LABELS) as Proc[]).map((p) => (
          <option key={p} value={p}>
            {PROC_LABELS[p]}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={() => update({ q: "", merchant: "", bucket: "", processor: "", refund_queue: "" })}
        className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-200 rounded-lg hover:bg-gray-50"
      >
        Reset
      </button>

      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        disabled={isPending}
      >
        {isPending ? "Refreshing..." : "Refresh"}
      </button>
    </div>
  );
}
