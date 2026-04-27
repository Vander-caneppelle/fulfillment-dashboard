import Link from "next/link";

type Tone = "neutral" | "green" | "yellow" | "orange" | "red";

const toneStyles: Record<Tone, { bg: string; iconBg: string; iconText: string; badge: string; ring: string }> = {
  neutral: {
    bg: "bg-white",
    iconBg: "bg-blue-50",
    iconText: "text-blue-600",
    badge: "bg-blue-50 text-blue-700",
    ring: "ring-blue-500",
  },
  green: {
    bg: "bg-white",
    iconBg: "bg-green-50",
    iconText: "text-green-600",
    badge: "bg-green-50 text-green-700",
    ring: "ring-green-500",
  },
  yellow: {
    bg: "bg-white",
    iconBg: "bg-yellow-50",
    iconText: "text-yellow-700",
    badge: "bg-yellow-50 text-yellow-800",
    ring: "ring-yellow-500",
  },
  orange: {
    bg: "bg-white",
    iconBg: "bg-orange-50",
    iconText: "text-orange-600",
    badge: "bg-orange-50 text-orange-700",
    ring: "ring-orange-500",
  },
  red: {
    bg: "bg-white",
    iconBg: "bg-red-50",
    iconText: "text-red-600",
    badge: "bg-red-50 text-red-700",
    ring: "ring-red-500",
  },
};

export function StatCard({
  label,
  value,
  subtitle,
  tone = "neutral",
  badgeText,
  icon,
  href,
  active,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  tone?: Tone;
  badgeText?: string;
  icon?: React.ReactNode;
  href?: string;
  active?: boolean;
}) {
  const t = toneStyles[tone];
  const baseClasses = `${t.bg} rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col gap-3 transition`;
  const interactive = href ? "cursor-pointer hover:shadow-md hover:-translate-y-0.5" : "";
  const activeRing = active ? `ring-2 ${t.ring} ring-offset-2` : "";
  const className = `${baseClasses} ${interactive} ${activeRing}`;

  const inner = (
    <>
      <div className="flex items-start justify-between">
        <div className={`${t.iconBg} ${t.iconText} w-12 h-12 rounded-xl flex items-center justify-center`}>
          {icon ?? <DefaultIcon />}
        </div>
        {badgeText && (
          <span className={`${t.badge} text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-full`}>
            {active ? "Active" : badgeText}
          </span>
        )}
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</div>
        <div className="text-3xl font-bold text-gray-900 mt-1">{value}</div>
        {subtitle && <div className="text-xs text-gray-500 mt-1">{subtitle}</div>}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={className} prefetch={false}>
        {inner}
      </Link>
    );
  }
  return <div className={className}>{inner}</div>;
}

function DefaultIcon() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
