import type { Processor } from "@/lib/queries";

const STYLES: Record<Processor, { label: string; classes: string }> = {
  stripe_gcc:  { label: "Stripe GCC",  classes: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  stripe_us:   { label: "Stripe US",   classes: "bg-rose-50 text-rose-700 border-rose-200" },
  tabby:       { label: "Tabby",       classes: "bg-purple-50 text-purple-700 border-purple-200" },
  tamara:      { label: "Tamara",      classes: "bg-amber-50 text-amber-700 border-amber-200" },
  paymob:      { label: "Paymob",      classes: "bg-sky-50 text-sky-700 border-sky-200" },
  other:       { label: "Other",       classes: "bg-gray-50 text-gray-700 border-gray-200" },
};

export function processorLabel(p: Processor): string {
  return STYLES[p].label;
}

export function ProcessorBadge({ processor }: { processor: Processor }) {
  const s = STYLES[processor];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${s.classes}`}>
      {s.label}
    </span>
  );
}
