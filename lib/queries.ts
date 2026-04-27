import { query } from "./db";

export type SlaBucket = "on_track" | "above_business" | "high_risk" | "refund_zone";
export type Processor = "stripe_gcc" | "stripe_us" | "tabby" | "tamara" | "paymob" | "other";

export type NotFulfilledOrder = {
  id: string;
  order_id: string;
  shopify_order_name: string | null;
  merchant_id: string;
  merchant_name: string;
  fulfillment_status: string;
  payment_status: string | null;
  order_status: string | null;
  created_at: string;
  days_old: number;
  sla_bucket: SlaBucket;
  amount_cents: number | null;
  currency: string | null;
  order_source: string | null;
  processor: Processor;
};

export type DashboardSummary = {
  total: number;
  on_track: number;
  above_business: number;
  high_risk: number;
  refund_zone: number;
};

export type ProcessorBreakdown = {
  processor: Processor;
  total: number;
  refund_zone: number;
};

export type RefundQueueSummary = {
  count: number;
  top_merchants: { merchant_name: string; count: number }[];
  by_currency: { currency: string; count: number; amount_cents: number }[];
};

const NOT_FULFILLED_FROM = `
  FROM order_info oi
  JOIN merchant m ON m.id = oi.merchant_id
`;

const NOT_FULFILLED_WHERE = `
  WHERE oi.deleted_at IS NULL
    AND m.deleted_at IS NULL
    AND COALESCE(m.is_test, false) = false
    AND oi.fulfillment_status IN ('pending','unfulfilled','partially_fulfilled')
    AND LOWER(oi.payment_status) = 'paid'
    AND (oi.order_status IS NULL OR oi.order_status NOT IN ('refunded','cancelled','partially_refunded'))
`;

const SLA_BUCKET_EXPR = `
  CASE
    WHEN EXTRACT(EPOCH FROM (NOW() - oi.created_at)) / 86400 <= 7 THEN 'on_track'
    WHEN EXTRACT(EPOCH FROM (NOW() - oi.created_at)) / 86400 <= 10 THEN 'above_business'
    WHEN EXTRACT(EPOCH FROM (NOW() - oi.created_at)) / 86400 <= 12 THEN 'high_risk'
    ELSE 'refund_zone'
  END
`;

// Stripe USA detection. Build a one-shot CTE that picks the latest
// stripeConfigCountry per stripe_transaction_id from the webhook table,
// then hash-join. A LEFT JOIN LATERAL re-runs the subquery per row and
// scans the JSON body of every stripe webhook each time — way too slow.
const STRIPE_COUNTRY_CTE = `
  WITH stripe_country AS (
    SELECT DISTINCT ON (body->'metadata'->>'object_id')
      (body->'metadata'->>'object_id') AS object_id,
      (body->>'stripeConfigCountry')   AS code
    FROM webhook
    WHERE webhook_type = 'stripe'
      AND body->>'event_type' = 'payment_intent.succeeded'
      AND deleted_at IS NULL
    ORDER BY body->'metadata'->>'object_id', created_at DESC
  )
`;

const STRIPE_COUNTRY_JOIN = `
  LEFT JOIN stripe_country scc ON scc.object_id = oi.stripe_transaction_id
`;

const PROCESSOR_EXPR = `
  CASE
    WHEN LOWER(oi.payment_gateway) = 'stripe'
      AND (oi.stripe_transaction_id LIKE '%_USA' OR oi.stripe_charge_id LIKE '%_USA' OR scc.code = 'USA')
      THEN 'stripe_us'
    WHEN LOWER(oi.payment_gateway) = 'stripe' THEN 'stripe_gcc'
    WHEN LOWER(oi.payment_gateway) = 'tabby' THEN 'tabby'
    WHEN LOWER(oi.payment_gateway) = 'tamara' THEN 'tamara'
    WHEN LOWER(oi.payment_gateway) = 'paymob' THEN 'paymob'
    ELSE 'other'
  END
`;

export async function getNotFulfilledOrders(opts: {
  search?: string;
  merchantId?: string;
  bucket?: SlaBucket | "all";
  processor?: Processor | "all";
  limit?: number;
}): Promise<NotFulfilledOrder[]> {
  const params: unknown[] = [];
  const filters: string[] = [];

  if (opts.search) {
    params.push(`%${opts.search}%`);
    filters.push(
      `(oi.shopify_order_name ILIKE $${params.length} OR m.name ILIKE $${params.length} OR oi.order_id ILIKE $${params.length})`
    );
  }
  if (opts.merchantId) {
    params.push(opts.merchantId);
    filters.push(`oi.merchant_id = $${params.length}`);
  }

  const bucketFilter =
    opts.bucket && opts.bucket !== "all"
      ? `AND ${SLA_BUCKET_EXPR} = '${opts.bucket}'`
      : "";

  const processorFilter =
    opts.processor && opts.processor !== "all"
      ? `AND ${PROCESSOR_EXPR} = '${opts.processor}'`
      : "";

  const sql = `
    ${STRIPE_COUNTRY_CTE}
    SELECT
      oi.id,
      oi.order_id,
      oi.shopify_order_name,
      oi.merchant_id,
      m.name AS merchant_name,
      oi.fulfillment_status,
      oi.payment_status,
      oi.order_status,
      oi.created_at,
      FLOOR(EXTRACT(EPOCH FROM (NOW() - oi.created_at)) / 86400)::int AS days_old,
      ${SLA_BUCKET_EXPR} AS sla_bucket,
      oi.transaction_amount_cents AS amount_cents,
      oi.transaction_currency AS currency,
      oi.order_source,
      ${PROCESSOR_EXPR} AS processor
    ${NOT_FULFILLED_FROM}
    ${STRIPE_COUNTRY_JOIN}
    ${NOT_FULFILLED_WHERE}
    ${filters.length ? "AND " + filters.join(" AND ") : ""}
    ${bucketFilter}
    ${processorFilter}
    ORDER BY oi.created_at ASC
    LIMIT ${opts.limit ?? 500}
  `;

  const { rows } = await query<Omit<NotFulfilledOrder, "created_at"> & { created_at: unknown }>(sql, params);
  return rows.map((r) => ({
    ...r,
    created_at:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at),
  }));
}

export async function getSummary(): Promise<DashboardSummary> {
  const sql = `
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE ${SLA_BUCKET_EXPR} = 'on_track')::int AS on_track,
      COUNT(*) FILTER (WHERE ${SLA_BUCKET_EXPR} = 'above_business')::int AS above_business,
      COUNT(*) FILTER (WHERE ${SLA_BUCKET_EXPR} = 'high_risk')::int AS high_risk,
      COUNT(*) FILTER (WHERE ${SLA_BUCKET_EXPR} = 'refund_zone')::int AS refund_zone
    ${NOT_FULFILLED_FROM}
    ${NOT_FULFILLED_WHERE}
  `;
  const { rows } = await query<DashboardSummary>(sql);
  return rows[0];
}

export async function getProcessorBreakdown(): Promise<ProcessorBreakdown[]> {
  const sql = `
    ${STRIPE_COUNTRY_CTE}
    SELECT
      ${PROCESSOR_EXPR} AS processor,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE ${SLA_BUCKET_EXPR} = 'refund_zone')::int AS refund_zone
    ${NOT_FULFILLED_FROM}
    ${STRIPE_COUNTRY_JOIN}
    ${NOT_FULFILLED_WHERE}
    GROUP BY processor
    ORDER BY total DESC
  `;
  const { rows } = await query<ProcessorBreakdown>(sql);
  return rows;
}

// Mirrors the auto-refund cron's classifier (the daily SQL job that picks
// orders to refund). Kept in sync with that query — if the cron logic changes,
// update both. The CASE expressions are NULL-safe (an inline NOT (...) wrapper
// would silently drop rows when shopify_order_name or ship_last is NULL).
const REFUND_CANDIDATES_CTE = `
  refund_candidates AS (
    SELECT oi.id, oi.order_id, oi.merchant_id, m.name AS merchant_name,
      oi.shopify_order_name, oi.payment_gateway, oi.payment_status,
      oi.fulfillment_status, oi.order_status, oi.order_source, oi.created_at,
      oi.transaction_amount_cents, oi.transaction_currency,
      oi.stripe_transaction_id, oi.stripe_charge_id,
      oa.first_name AS ship_first, oa.last_name AS ship_last,
      COALESCE((SELECT BOOL_OR(le.payout_id IS NOT NULL) FROM ledger_entry le
        WHERE le.order_id = oi.order_id AND le.deleted_at IS NULL AND le.cancelled_at IS NULL),
        false) AS is_paid_out,
      scc.code AS stripe_config_country
    FROM order_info oi
    JOIN merchant m ON m.id = oi.merchant_id AND COALESCE(m.is_test, false) = false
    LEFT JOIN "order" o ON o.id = oi.order_id
    LEFT JOIN order_address oa ON oa.id = o.shipping_address_id
    LEFT JOIN stripe_country scc ON scc.object_id = oi.stripe_transaction_id
    WHERE oi.fulfillment_status = 'pending'
      AND COALESCE(oi.is_refunded, false) = false
      AND COALESCE(oi.is_partially_refunded, false) = false
      AND COALESCE(oi.order_status, '') NOT IN ('cancelled','refunded','dispute_lost')
      AND oi.dispute_id IS NULL
      AND oi.deleted_at IS NULL
      AND oi.created_at <= NOW() - INTERVAL '12 days'
  ),
  refund_eligible AS (
    SELECT *,
      CASE
        WHEN (stripe_transaction_id LIKE '%_USA' OR stripe_charge_id LIKE '%_USA' OR stripe_config_country = 'USA') THEN 'usa_blocked'
        WHEN is_paid_out THEN 'paid_out'
        WHEN LOWER(COALESCE(payment_gateway,'')) <> 'stripe' THEN 'non_stripe_psp'
        WHEN transaction_amount_cents IS NULL OR transaction_amount_cents <= 0 THEN 'invalid_amount'
        ELSE 'refundable'
      END AS outcome,
      CASE
        WHEN shopify_order_name IN ('#100107796','Unni_107415','#100110828','#100110923','Unni_109321','#SGM34929','#SGM34935') THEN true
        WHEN shopify_order_name ~* '\\mtest\\M' THEN true
        WHEN LOWER(TRIM(ship_last)) = 'test' THEN true
        WHEN (LOWER(TRIM(ship_first)), LOWER(TRIM(ship_last))) IN (
          ('vander','test'),('vander','test email'),('vander','noy ship'),('vander','caneppelle'),
          ('aman','test'),('salim','rennewi'),('hatem','saadallah'),('team','sellabroad'),
          ('shehab','mostafa'),('shehab','sherif'),('curtis','oyakoya')) THEN true
        ELSE false
      END AS is_test_order
    FROM refund_candidates
  )
`;

export async function getRefundQueueOrders(opts: {
  search?: string;
  merchantId?: string;
  limit?: number;
}): Promise<NotFulfilledOrder[]> {
  const params: unknown[] = [];
  const filters: string[] = [];

  if (opts.search) {
    params.push(`%${opts.search}%`);
    filters.push(
      `(oi.shopify_order_name ILIKE $${params.length} OR oi.merchant_name ILIKE $${params.length} OR oi.order_id ILIKE $${params.length})`
    );
  }
  if (opts.merchantId) {
    params.push(opts.merchantId);
    filters.push(`oi.merchant_id = $${params.length}`);
  }

  // refund_eligible rows that pass the cron's outcome+test_order gate are,
  // by definition, non-USA Stripe → processor = 'stripe_gcc' for all rows.
  const sql = `
    WITH stripe_country AS (
      SELECT DISTINCT ON (body->'metadata'->>'object_id')
        (body->'metadata'->>'object_id') AS object_id,
        (body->>'stripeConfigCountry')   AS code
      FROM webhook
      WHERE webhook_type = 'stripe'
        AND body->>'event_type' = 'payment_intent.succeeded'
        AND deleted_at IS NULL
      ORDER BY body->'metadata'->>'object_id', created_at DESC
    ),
    ${REFUND_CANDIDATES_CTE}
    SELECT
      oi.id,
      oi.order_id,
      oi.shopify_order_name,
      oi.merchant_id,
      oi.merchant_name,
      oi.fulfillment_status,
      oi.payment_status,
      oi.order_status,
      oi.created_at,
      FLOOR(EXTRACT(EPOCH FROM (NOW() - oi.created_at)) / 86400)::int AS days_old,
      'refund_zone'::text AS sla_bucket,
      oi.transaction_amount_cents AS amount_cents,
      oi.transaction_currency AS currency,
      oi.order_source,
      'stripe_gcc'::text AS processor
    FROM refund_eligible oi
    WHERE oi.outcome = 'refundable' AND oi.is_test_order = false
    ${filters.length ? "AND " + filters.join(" AND ") : ""}
    ORDER BY oi.created_at ASC
    LIMIT ${opts.limit ?? 500}
  `;

  const { rows } = await query<Omit<NotFulfilledOrder, "created_at"> & { created_at: unknown }>(sql, params);
  return rows.map((r) => ({
    ...r,
    created_at:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : String(r.created_at),
  }));
}

export async function getRefundQueueSummary(): Promise<RefundQueueSummary> {
  // Single round-trip: pull the eligible set once and aggregate three views.
  const sql = `
    WITH stripe_country AS (
      SELECT DISTINCT ON (body->'metadata'->>'object_id')
        (body->'metadata'->>'object_id') AS object_id,
        (body->>'stripeConfigCountry')   AS code
      FROM webhook
      WHERE webhook_type = 'stripe'
        AND body->>'event_type' = 'payment_intent.succeeded'
        AND deleted_at IS NULL
      ORDER BY body->'metadata'->>'object_id', created_at DESC
    ),
    ${REFUND_CANDIDATES_CTE},
    eligible AS (
      SELECT * FROM refund_eligible WHERE outcome = 'refundable' AND is_test_order = false
    )
    SELECT
      (SELECT COUNT(*)::int FROM eligible) AS count,
      (SELECT COALESCE(json_agg(t ORDER BY t.count DESC, t.merchant_name) FILTER (WHERE t.count > 0), '[]'::json)
         FROM (SELECT merchant_name, COUNT(*)::int AS count FROM eligible
               GROUP BY merchant_name ORDER BY count DESC LIMIT 5) t) AS top_merchants,
      (SELECT COALESCE(json_agg(t), '[]'::json)
         FROM (SELECT UPPER(COALESCE(transaction_currency,'?')) AS currency,
                      COUNT(*)::int AS count,
                      SUM(transaction_amount_cents)::bigint AS amount_cents
               FROM eligible GROUP BY currency ORDER BY count DESC) t) AS by_currency
  `;
  const { rows } = await query<{
    count: number;
    top_merchants: RefundQueueSummary["top_merchants"];
    by_currency: { currency: string; count: number; amount_cents: string | number }[];
  }>(sql);
  const r = rows[0];
  return {
    count: r.count,
    top_merchants: r.top_merchants ?? [],
    by_currency: (r.by_currency ?? []).map((c) => ({
      ...c,
      amount_cents: Number(c.amount_cents),
    })),
  };
}

export async function getMerchantsWithPending(): Promise<{ id: string; name: string; count: number }[]> {
  const sql = `
    SELECT m.id, m.name, COUNT(*)::int AS count
    ${NOT_FULFILLED_FROM}
    ${NOT_FULFILLED_WHERE}
    GROUP BY m.id, m.name
    ORDER BY count DESC, m.name ASC
  `;
  const { rows } = await query<{ id: string; name: string; count: number }>(sql);
  return rows;
}
