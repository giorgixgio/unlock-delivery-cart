-- Accountant By SKU: show the selling price each SKU actually sold at.
-- gross_amount = the money the customer paid for the product itself (order total minus the
-- customer's delivery fee), allocated across lines with the same weights attributed_amount uses,
-- so gross stays independent of Onway's charges and gift lines keep their configured value.

-- 1. _accountant_lines gains gross_amount (customer-paid product money, ex delivery fee)
DROP FUNCTION IF EXISTS public._accountant_lines(date, date, text, text, text);

CREATE FUNCTION public._accountant_lines(
  p_from date,
  p_to date,
  p_store text DEFAULT 'all'::text,
  p_source text DEFAULT 'all'::text,
  p_sku_search text DEFAULT NULL::text
)
RETURNS TABLE(
  shipment_id uuid,
  sale_date date,
  payout_date date,
  tracking_number text,
  order_number text,
  store text,
  source text,
  final_price numeric,
  onway_fee numeric,
  net_payout numeric,
  line_idx integer,
  sku text,
  title text,
  qty integer,
  attributed_amount numeric,
  is_gift boolean,
  gross_amount numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
 RETURN QUERY EXECUTE $q$
  WITH active_gifts AS (
    SELECT
      lower(trim(code)) AS code_key,
      code,
      display_title,
      unit_value
    FROM public.accountant_gift_items
    WHERE is_active = true
  ),
  base_shipments AS (
    SELECT
      cs.id AS shipment_id,
      cs.original_order_id,
      (cs.final_status_date AT TIME ZONE 'Asia/Tbilisi')::date AS sale_date,
      public.onway_expected_payout_date((cs.final_status_date AT TIME ZONE 'Asia/Tbilisi')::date) AS payout_date,
      cs.tracking_number,
      coalesce(nullif(trim(cs.order_number), ''), o.public_order_number, '') AS order_number,
      CASE
        WHEN lower(coalesce(cs.sender_name, '')) LIKE '%ტრენდმარტ%'
          OR lower(coalesce(cs.sender_name, '')) LIKE '%trendmart%' THEN '[REDACTED]'
        WHEN lower(coalesce(cs.sender_name, '')) LIKE '%ბიგმარტ%'
          OR lower(coalesce(cs.sender_name, '')) LIKE '%bigmart%' THEN 'BigMart'
        WHEN cs.original_order_id IS NOT NULL THEN COALESCE(
          (
            SELECT CASE WHEN p.warehouse = 'A' THEN 'BigMart' ELSE '[REDACTED]' END
            FROM public.order_items oi
            LEFT JOIN public.products p
              ON p.id = oi.product_id OR lower(trim(p.sku)) = lower(trim(oi.sku))
            WHERE oi.order_id = cs.original_order_id
            LIMIT 1
          ),
          'Unknown'
        )
        ELSE 'Unknown'
      END AS store,
      cs.source,
      round(coalesce(cs.cod_amount, 0)::numeric, 2) AS final_price,
      CASE
        WHEN cs.source = 'api' THEN
          round(
            (
              coalesce(cs.onway_shipping_price, 0)
              + coalesce(cs.onway_extra_services_price, 0)
              + round((coalesce(cs.cod_amount, 0) * 0.02)::numeric, 2)
            )::numeric,
            2
          )
        WHEN cs.onway_shipping_price IS NOT NULL OR cs.onway_extra_services_price IS NOT NULL THEN
          round((coalesce(cs.onway_shipping_price, 0) + coalesce(cs.onway_extra_services_price, 0))::numeric, 2)
        ELSE NULL
      END AS onway_fee,
      CASE
        WHEN cs.source = 'api' THEN
          round(
            (
              coalesce(cs.company_receives, 0)
              - round((coalesce(cs.cod_amount, 0) * 0.02)::numeric, 2)
            )::numeric,
            2
          )
        ELSE round(coalesce(cs.company_receives, 0)::numeric, 2)
      END AS net_payout,
      cs.comment_items,
      cs.sku AS fallback_sku,
      cs.quantity AS fallback_qty
    FROM public.courier_shipments cs
    LEFT JOIN public.orders o ON o.id = cs.original_order_id
    WHERE cs.derived_state = 'DELIVERED'
      AND cs.is_return = false
      AND cs.final_status_date IS NOT NULL
      AND cs.final_status_date >= ($1::timestamp AT TIME ZONE 'Asia/Tbilisi')
      AND cs.final_status_date < (($2 + 1)::timestamp AT TIME ZONE 'Asia/Tbilisi')
      AND ($4 IS NULL OR lower($4) = 'all' OR lower(cs.source) = lower($4))
      AND NOT (cs.original_order_id IS NOT NULL AND public.is_test_order(cs.original_order_id))
      AND NOT (cs.sku IS NOT NULL AND public.is_test_sku(cs.sku))
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(cs.comment_items) = 'array' THEN cs.comment_items ELSE '[]'::jsonb END
        ) it
        WHERE public.is_test_sku(it->>'code')
           OR public.is_test_sku('G888-T4656-' || coalesce(it->>'code', ''))
      )
  ),
  store_filtered AS (
    SELECT *
    FROM base_shipments
    WHERE $3 IS NULL OR lower($3) = 'all' OR lower(store) = lower($3)
  ),
  order_item_candidates AS (
    SELECT
      sf.shipment_id,
      sf.sale_date,
      sf.payout_date,
      sf.tracking_number,
      sf.order_number,
      sf.store,
      sf.source,
      sf.final_price,
      sf.onway_fee,
      sf.net_payout,
      oi.product_id,
      oi.sku AS oi_sku,
      oi.title AS oi_title,
      greatest(1, coalesce(oi.quantity, 1))::int AS qty,
      coalesce(oi.is_gift, false) AS is_oi_gift,
      (ag.code IS NOT NULL) AS is_configured_gift,
      ag.code AS gift_code,
      ag.display_title AS gift_title,
      coalesce(ag.unit_value, 0::numeric) AS gift_unit_value,
      coalesce(oi.unit_price, 0)::numeric AS oi_unit_price,
      bool_or(NOT coalesce(oi.is_gift, false) AND ag.code IS NULL) OVER (PARTITION BY sf.shipment_id) AS has_paid_items,
      row_number() OVER (
        PARTITION BY sf.shipment_id
        ORDER BY (ag.code IS NOT NULL) ASC, coalesce(oi.is_gift, false) ASC, oi.id ASC
      )::int AS line_idx
    FROM store_filtered sf
    JOIN public.order_items oi ON oi.order_id = sf.original_order_id
    LEFT JOIN active_gifts ag ON ag.code_key = lower(trim(coalesce(oi.sku, '')))
    WHERE sf.original_order_id IS NOT NULL
  ),
  order_lines_resolved AS (
    SELECT
      oic.shipment_id,
      oic.sale_date,
      oic.payout_date,
      oic.tracking_number,
      oic.order_number,
      oic.store,
      oic.source,
      oic.final_price,
      oic.onway_fee,
      oic.net_payout,
      oic.line_idx,
      CASE
        WHEN oic.is_configured_gift THEN oic.gift_code
        ELSE coalesce(prod.sku, nullif(trim(oic.oi_sku), ''), 'UNKNOWN')
      END AS sku,
      CASE
        WHEN oic.is_configured_gift THEN oic.gift_title
        ELSE coalesce(nullif(trim(prod.title), ''), nullif(trim(oic.oi_title), ''), 'Unknown SKU')
      END AS title,
      oic.qty,
      CASE
        WHEN oic.is_configured_gift OR oic.is_oi_gift THEN 0::numeric
        ELSE greatest(0::numeric, coalesce(nullif(oic.oi_unit_price, 0), prod.price, 0::numeric))
      END AS unit_price,
      oic.is_configured_gift AS is_gift,
      CASE WHEN oic.is_configured_gift THEN oic.gift_unit_value ELSE 0::numeric END AS gift_unit_value
    FROM order_item_candidates oic
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title, p.price
      FROM public.products p
      WHERE NOT oic.is_configured_gift
        AND (
          (oic.product_id IS NOT NULL AND p.id = oic.product_id)
          OR (
            oic.product_id IS NULL
            AND nullif(trim(coalesce(oic.oi_sku, '')), '') IS NOT NULL
            AND (
              lower(trim(p.sku)) = lower(trim(oic.oi_sku))
              OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(oic.oi_sku))
            )
          )
        )
      ORDER BY (oic.product_id IS NOT NULL AND p.id = oic.product_id) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON true
    WHERE (NOT oic.has_paid_items) OR (NOT oic.is_oi_gift) OR oic.is_configured_gift
  ),
  linked_comment_gifts AS (
    SELECT
      sf.shipment_id,
      sf.sale_date,
      sf.payout_date,
      sf.tracking_number,
      sf.order_number,
      sf.store,
      sf.source,
      sf.final_price,
      sf.onway_fee,
      sf.net_payout,
      1000 + el.ord::int AS line_idx,
      ag.code AS sku,
      ag.display_title AS title,
      greatest(
        1,
        coalesce(
          nullif(regexp_replace(coalesce(el.val->>'qty', '1'), '[^0-9]', '', 'g'), '')::int,
          1
        )
      ) AS qty,
      0::numeric AS unit_price,
      true AS is_gift,
      ag.unit_value AS gift_unit_value
    FROM store_filtered sf
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(sf.comment_items) = 'array' THEN sf.comment_items ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS el(val, ord)
    JOIN active_gifts ag ON ag.code_key = lower(trim(coalesce(el.val->>'code', '')))
    WHERE EXISTS (SELECT 1 FROM order_lines_resolved ol WHERE ol.shipment_id = sf.shipment_id)
      AND NOT EXISTS (
        SELECT 1 FROM order_lines_resolved ol
        WHERE ol.shipment_id = sf.shipment_id
          AND lower(trim(ol.sku)) = ag.code_key
      )
  ),
  raw_comment_lines AS (
    SELECT
      sf.shipment_id,
      sf.sale_date,
      sf.payout_date,
      sf.tracking_number,
      sf.order_number,
      sf.store,
      sf.source,
      sf.final_price,
      sf.onway_fee,
      sf.net_payout,
      el.ord::int AS line_idx,
      trim(el.val->>'code') AS raw_code,
      greatest(
        1,
        coalesce(
          nullif(regexp_replace(coalesce(el.val->>'qty', '1'), '[^0-9]', '', 'g'), '')::int,
          1
        )
      ) AS qty
    FROM store_filtered sf
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(sf.comment_items) = 'array' THEN sf.comment_items ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS el(val, ord)
    WHERE NOT EXISTS (SELECT 1 FROM order_lines_resolved ol WHERE ol.shipment_id = sf.shipment_id)
      AND nullif(trim(coalesce(el.val->>'code', '')), '') IS NOT NULL
      AND lower(trim(el.val->>'code')) NOT IN (
        'exact_sku_match',
        'low_confidence_address',
        'address_too_short',
        'sku_overlap',
        'same_cookie',
        'same_phone',
        'same_address',
        'rapid_reorder'
      )
  ),
  fallback_lines AS (
    SELECT
      sf.shipment_id,
      sf.sale_date,
      sf.payout_date,
      sf.tracking_number,
      sf.order_number,
      sf.store,
      sf.source,
      sf.final_price,
      sf.onway_fee,
      sf.net_payout,
      1 AS line_idx,
      coalesce(nullif(trim(sf.fallback_sku), ''), 'UNKNOWN') AS raw_code,
      greatest(1, coalesce(sf.fallback_qty, 1)) AS qty
    FROM store_filtered sf
    WHERE NOT EXISTS (SELECT 1 FROM order_lines_resolved ol WHERE ol.shipment_id = sf.shipment_id)
      AND NOT EXISTS (SELECT 1 FROM raw_comment_lines rl WHERE rl.shipment_id = sf.shipment_id)
  ),
  unlinked_lines AS (
    SELECT * FROM raw_comment_lines
    UNION ALL
    SELECT * FROM fallback_lines
  ),
  unlinked_resolved AS (
    SELECT
      ul.shipment_id,
      ul.sale_date,
      ul.payout_date,
      ul.tracking_number,
      ul.order_number,
      ul.store,
      ul.source,
      ul.final_price,
      ul.onway_fee,
      ul.net_payout,
      ul.line_idx,
      CASE WHEN ag.code IS NOT NULL THEN ag.code ELSE coalesce(prod.sku, ul.raw_code) END AS sku,
      CASE WHEN ag.code IS NOT NULL THEN ag.display_title ELSE coalesce(nullif(trim(prod.title), ''), 'Unknown SKU') END AS title,
      ul.qty,
      CASE WHEN ag.code IS NOT NULL THEN 0::numeric ELSE greatest(0::numeric, coalesce(prod.price, 0::numeric)) END AS unit_price,
      (ag.code IS NOT NULL) AS is_gift,
      coalesce(ag.unit_value, 0::numeric) AS gift_unit_value
    FROM unlinked_lines ul
    LEFT JOIN active_gifts ag ON ag.code_key = lower(trim(ul.raw_code))
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title, p.price
      FROM public.products p
      WHERE ag.code IS NULL
        AND (
          lower(trim(p.sku)) = lower(trim(ul.raw_code))
          OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(ul.raw_code))
          OR lower(trim(p.sku)) = 'g888-t4656-' || regexp_replace(lower(trim(ul.raw_code)), '_[0-9]+$', '')
        )
      ORDER BY (lower(trim(p.sku)) = lower(trim(ul.raw_code))) DESC,
               (lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(ul.raw_code))) DESC,
               p.created_at DESC
      LIMIT 1
    ) prod ON ul.raw_code <> 'UNKNOWN'
  ),
  resolved AS (
    SELECT * FROM order_lines_resolved
    UNION ALL
    SELECT * FROM linked_comment_gifts
    UNION ALL
    SELECT * FROM unlinked_resolved
  ),
  sku_filtered_shipments AS (
    SELECT DISTINCT r.shipment_id
    FROM resolved r
    WHERE nullif(trim(coalesce($5, '')), '') IS NULL
       OR r.sku ILIKE '%' || trim($5) || '%'
       OR r.title ILIKE '%' || trim($5) || '%'
  ),
  weighted AS (
    SELECT
      r.*,
      count(*) FILTER (WHERE NOT r.is_gift) OVER (PARTITION BY r.shipment_id) AS paid_count,
      CASE WHEN r.is_gift THEN round((r.gift_unit_value * r.qty)::numeric, 2) ELSE 0::numeric END AS gift_raw_amount,
      coalesce(sum(CASE WHEN r.is_gift THEN round((r.gift_unit_value * r.qty)::numeric, 2) ELSE 0::numeric END) OVER (PARTITION BY r.shipment_id), 0::numeric) AS gift_raw_sum,
      coalesce(sum(r.qty::numeric) FILTER (WHERE r.is_gift) OVER (PARTITION BY r.shipment_id), 0::numeric) AS gift_qty_sum,
      coalesce(sum(r.unit_price * r.qty) FILTER (WHERE NOT r.is_gift) OVER (PARTITION BY r.shipment_id), 0::numeric) AS paid_price_weight_sum,
      coalesce(sum(r.qty::numeric) FILTER (WHERE NOT r.is_gift) OVER (PARTITION BY r.shipment_id), 0::numeric) AS paid_qty_weight_sum,
      coalesce(o.shipping_fee, 0)::numeric AS order_shipping_fee
    FROM resolved r
    JOIN sku_filtered_shipments sfs ON sfs.shipment_id = r.shipment_id
    LEFT JOIN public.courier_shipments cs ON cs.id = r.shipment_id
    LEFT JOIN public.orders o ON o.id = cs.original_order_id
  ),
  pools AS (
    SELECT
      w.*,
      CASE
        WHEN w.paid_count = 0 THEN w.net_payout
        ELSE least(w.gift_raw_sum, greatest(0::numeric, w.net_payout))
      END AS gift_pool,
      CASE
        WHEN w.paid_count = 0 THEN greatest(0::numeric, w.final_price - w.order_shipping_fee)
        ELSE least(w.gift_raw_sum, greatest(0::numeric, w.final_price - w.order_shipping_fee))
      END AS gift_pool_gross
    FROM weighted w
  ),
  shares AS (
    SELECT
      p.*,
      (p.net_payout - p.gift_pool) AS paid_pool,
      (greatest(0::numeric, p.final_price - p.order_shipping_fee) - p.gift_pool_gross) AS paid_pool_gross,
      CASE
        WHEN p.is_gift THEN
          CASE WHEN p.gift_raw_sum > 0 THEN p.gift_raw_amount ELSE p.qty::numeric END
        ELSE
          CASE WHEN p.paid_price_weight_sum > 0 THEN (p.unit_price * p.qty) ELSE p.qty::numeric END
      END AS eff_weight,
      CASE
        WHEN p.is_gift THEN
          CASE WHEN p.gift_raw_sum > 0 THEN p.gift_raw_sum ELSE p.gift_qty_sum END
        ELSE
          CASE WHEN p.paid_price_weight_sum > 0 THEN p.paid_price_weight_sum ELSE p.paid_qty_weight_sum END
      END AS eff_total
    FROM pools p
  ),
  rounded AS (
    SELECT
      s.*,
      CASE
        WHEN s.is_gift THEN
          CASE
            WHEN s.paid_count > 0 AND s.gift_raw_sum <= greatest(0::numeric, s.net_payout)
              THEN s.gift_raw_amount
            ELSE round((s.gift_pool * s.eff_weight / nullif(s.eff_total, 0))::numeric, 2)
          END
        ELSE
          round((s.paid_pool * s.eff_weight / nullif(s.eff_total, 0))::numeric, 2)
      END AS base_share,
      CASE
        WHEN s.is_gift THEN
          CASE
            WHEN s.paid_count > 0 AND s.gift_raw_sum <= greatest(0::numeric, s.final_price - s.order_shipping_fee)
              THEN s.gift_raw_amount
            ELSE round((s.gift_pool_gross * s.eff_weight / nullif(s.eff_total, 0))::numeric, 2)
          END
        ELSE
          round((s.paid_pool_gross * s.eff_weight / nullif(s.eff_total, 0))::numeric, 2)
      END AS gross_base_share,
      row_number() OVER (PARTITION BY s.shipment_id, s.is_gift ORDER BY s.eff_weight DESC, s.line_idx ASC) AS grp_rn
    FROM shares s
  ),
  finalized AS (
    SELECT
      rd.shipment_id,
      rd.sale_date,
      rd.payout_date,
      rd.tracking_number,
      rd.order_number,
      rd.store,
      rd.source,
      rd.final_price,
      rd.onway_fee,
      rd.net_payout,
      rd.line_idx,
      rd.sku,
      rd.title,
      rd.qty,
      CASE
        WHEN rd.is_gift THEN
          CASE
            WHEN rd.grp_rn = 1
              THEN rd.base_share + (rd.gift_pool - sum(rd.base_share) OVER (PARTITION BY rd.shipment_id, rd.is_gift))
            ELSE rd.base_share
          END
        ELSE
          CASE
            WHEN rd.grp_rn = 1
              THEN rd.base_share + (rd.paid_pool - sum(rd.base_share) OVER (PARTITION BY rd.shipment_id, rd.is_gift))
            ELSE rd.base_share
          END
      END AS attributed_amount,
      rd.is_gift,
      CASE
        WHEN rd.is_gift THEN
          CASE
            WHEN rd.grp_rn = 1
              THEN rd.gross_base_share + (rd.gift_pool_gross - sum(rd.gross_base_share) OVER (PARTITION BY rd.shipment_id, rd.is_gift))
            ELSE rd.gross_base_share
          END
        ELSE
          CASE
            WHEN rd.grp_rn = 1
              THEN rd.gross_base_share + (rd.paid_pool_gross - sum(rd.gross_base_share) OVER (PARTITION BY rd.shipment_id, rd.is_gift))
            ELSE rd.gross_base_share
          END
      END AS gross_amount
    FROM rounded rd
  )
  SELECT * FROM finalized
 $q$ USING p_from, p_to, p_store, p_source, p_sku_search;
END;
$function$;

REVOKE ALL ON FUNCTION public._accountant_lines(date, date, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._accountant_lines(date, date, text, text, text) TO service_role;

-- 2. accountant_by_sku returns gross_amount and avg_selling_price (gross / units) per SKU row
CREATE OR REPLACE FUNCTION public.accountant_by_sku(
  p_from date,
  p_to date,
  p_store text DEFAULT 'all'::text,
  p_source text DEFAULT 'all'::text,
  p_sku_search text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_rows jsonb;
  v_total_net numeric;
  v_total_units int;
  v_total_gift_units int;
  v_total_gross numeric;
  v_delivered numeric;
  v_failed numeric;
  v_today date := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS MATERIALIZED (
    SELECT l.sku, l.title, l.qty, l.shipment_id, l.attributed_amount, l.is_gift, l.gross_amount
    FROM public._accountant_lines(p_from, p_to, p_store, p_source, p_sku_search) l
    WHERE l.payout_date <= v_today
  ),
  failed AS MATERIALIZED (
    SELECT f.shipment_id, f.failed_fee, cs.original_order_id, cs.sku AS cs_sku, cs.comment_items
    FROM public._accountant_failed_shipments(p_from, p_to, p_store, p_source, p_sku_search) f
    JOIN public.courier_shipments cs ON cs.id = f.shipment_id
    WHERE f.payout_date <= v_today
  ),
  active_gift_codes AS (
    SELECT lower(trim(code)) AS code_key
    FROM public.accountant_gift_items
    WHERE is_active = true
  ),
  failed_item_lines AS (
    SELECT fa.shipment_id, fa.failed_fee,
      coalesce(prod.sku, nullif(trim(oi.sku), ''), 'UNKNOWN') AS sku,
      coalesce(nullif(trim(prod.title), ''), nullif(trim(oi.title), ''), 'Unknown SKU') AS title,
      greatest(1, coalesce(oi.quantity, 1))::numeric AS qty
    FROM failed fa
    JOIN public.order_items oi
      ON oi.order_id = fa.original_order_id
     AND NOT coalesce(oi.is_gift, false)
     AND lower(trim(coalesce(oi.sku, ''))) NOT IN (SELECT code_key FROM active_gift_codes)
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title FROM public.products p
      WHERE (oi.product_id IS NOT NULL AND p.id = oi.product_id)
         OR (oi.product_id IS NULL AND nullif(trim(coalesce(oi.sku, '')), '') IS NOT NULL
             AND (lower(trim(p.sku)) = lower(trim(oi.sku)) OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(oi.sku))))
      ORDER BY (oi.product_id IS NOT NULL AND p.id = oi.product_id) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON true
  ),
  failed_fallback_raw AS (
    SELECT fa.shipment_id, fa.failed_fee,
      coalesce(
        nullif(trim(fa.cs_sku), ''),
        (
          SELECT nullif(trim(el->>'code'), '')
          FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(fa.comment_items) = 'array' THEN fa.comment_items ELSE '[]'::jsonb END
          ) el
          WHERE nullif(trim(coalesce(el->>'code', '')), '') IS NOT NULL
            AND lower(trim(el->>'code')) NOT IN (SELECT code_key FROM active_gift_codes)
          LIMIT 1
        ),
        'UNKNOWN'
      ) AS raw_code
    FROM failed fa
    WHERE NOT EXISTS (SELECT 1 FROM failed_item_lines fl WHERE fl.shipment_id = fa.shipment_id)
  ),
  failed_fallback_lines AS (
    SELECT fr.shipment_id, fr.failed_fee,
      coalesce(prod.sku, fr.raw_code) AS sku,
      coalesce(nullif(trim(prod.title), ''), 'Unknown SKU') AS title,
      1::numeric AS qty
    FROM failed_fallback_raw fr
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title FROM public.products p
      WHERE lower(trim(p.sku)) = lower(trim(fr.raw_code))
         OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(fr.raw_code))
      ORDER BY (lower(trim(p.sku)) = lower(trim(fr.raw_code))) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON fr.raw_code <> 'UNKNOWN'
  ),
  failed_lines AS (
    SELECT x.sku, x.title, x.failed_fee * x.qty / sum(x.qty) OVER (PARTITION BY x.shipment_id) AS fee
    FROM (SELECT * FROM failed_item_lines UNION ALL SELECT * FROM failed_fallback_lines) x
  ),
  delivered_agg AS (
    SELECT
      sku,
      is_gift,
      max(title) AS title,
      sum(qty)::int AS units_sold,
      count(DISTINCT shipment_id)::int AS orders_count,
      round(sum(attributed_amount)::numeric, 2) AS amount,
      round(sum(gross_amount)::numeric, 2) AS gross_amount
    FROM lines
    GROUP BY sku, is_gift
  ),
  failed_agg AS (
    SELECT sku, max(title) AS title, sum(fee) AS fee FROM failed_lines GROUP BY sku
  ),
  matched AS (
    SELECT f.sku, f.fee
    FROM failed_agg f
    JOIN delivered_agg d ON d.sku = f.sku AND NOT d.is_gift
  ),
  orphan AS (
    SELECT coalesce((SELECT sum(fee) FROM failed_agg), 0) - coalesce((SELECT sum(fee) FROM matched), 0) AS fee
  ),
  paid_amount_total AS (
    SELECT coalesce(sum(amount), 0) AS total FROM delivered_agg WHERE NOT is_gift
  ),
  base AS (
    SELECT
      d.sku,
      d.is_gift,
      d.title,
      d.units_sold,
      d.orders_count,
      d.amount,
      d.gross_amount,
      CASE
        WHEN d.is_gift THEN d.amount
        ELSE d.amount - coalesce(m.fee, 0)
      END AS net
    FROM delivered_agg d
    LEFT JOIN matched m ON m.sku = d.sku AND NOT d.is_gift
  ),
  agg AS (
    SELECT
      b.sku,
      b.is_gift,
      b.title,
      b.units_sold,
      b.orders_count,
      b.gross_amount,
      CASE
        WHEN b.is_gift THEN round(b.net::numeric, 2)
        ELSE round(
          (
            b.net - (SELECT fee FROM orphan) * CASE
              WHEN (SELECT total FROM paid_amount_total) > 0
                THEN b.amount / (SELECT total FROM paid_amount_total)
              ELSE 0
            END
          )::numeric,
          2
        )
      END AS net_payout_attributed
    FROM base b
  ),
  ranked AS (
    SELECT
      a.*,
      row_number() OVER (ORDER BY a.is_gift ASC, a.net_payout_attributed DESC, a.units_sold DESC, a.sku ASC) AS rn
    FROM agg a
  ),
  fixed AS (
    SELECT
      r.sku,
      r.is_gift,
      r.title,
      r.units_sold,
      r.orders_count,
      r.gross_amount,
      r.net_payout_attributed + CASE
        WHEN r.rn = 1 THEN
          (round(coalesce((SELECT sum(attributed_amount) FROM lines), 0)::numeric, 2)
           - round(coalesce((SELECT sum(failed_fee) FROM failed), 0)::numeric, 2))
          - (SELECT sum(net_payout_attributed) FROM agg)
        ELSE 0
      END AS net_payout_attributed,
      r.rn
    FROM ranked r
  )
  SELECT
    coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'sku', f.sku,
            'title', f.title,
            'units_sold', f.units_sold,
            'orders_count', f.orders_count,
            'net_payout_attributed', f.net_payout_attributed,
            'gross_amount', f.gross_amount,
            'avg_selling_price', round((f.gross_amount / nullif(f.units_sold, 0))::numeric, 2),
            'is_gift', f.is_gift
          )
          ORDER BY f.rn
        )
        FROM fixed f
      ),
      '[]'::jsonb
    ),
    coalesce((SELECT round(sum(attributed_amount)::numeric, 2) FROM lines), 0),
    coalesce((SELECT round(sum(failed_fee)::numeric, 2) FROM failed), 0),
    coalesce((SELECT sum(units_sold)::int FROM agg WHERE NOT is_gift), 0),
    coalesce((SELECT sum(units_sold)::int FROM agg WHERE is_gift), 0),
    coalesce((SELECT round(sum(gross_amount)::numeric, 2) FROM lines), 0)
  INTO v_rows, v_delivered, v_failed, v_total_units, v_total_gift_units, v_total_gross;

  v_total_net := round(v_delivered - v_failed, 2);

  RETURN jsonb_build_object(
    'rows', v_rows,
    'total_units', v_total_units,
    'total_gift_units', v_total_gift_units,
    'total_delivered_payout', v_total_net,
    'pending_delivered_payout', 0,
    'paid_failed_delivery_fees', 0,
    'total_net_payout', v_total_net,
    'total_gross', coalesce(v_total_gross, 0)
  );
END;
$function$;

-- 3. Self-check: gross_amount must reconcile to the money the customer paid for the product
--    (order total minus their delivery fee). If it does not, this migration rolls back and the
--    live accountant reports keep their previous definitions.
DO $$
DECLARE
  v_shipments int;
  v_bad int;
BEGIN
  SELECT count(*)::int INTO v_shipments
  FROM (SELECT DISTINCT shipment_id FROM public._accountant_lines('2026-11-20','2026-11-26','all','all',NULL)) s;
  IF v_shipments = 0 THEN
    RAISE EXCEPTION 'self-check found no delivered shipments in 2026-11-20..2026-11-26';
  END IF;

  SELECT count(*)::int INTO v_bad
  FROM (
    SELECT
      l.shipment_id,
      sum(l.gross_amount) AS gross,
      max(l.final_price) AS final_price,
      count(*) FILTER (WHERE l.gross_amount IS NULL) AS nulls
    FROM public._accountant_lines('2026-11-20','2026-11-26','all','all',NULL) l
    GROUP BY l.shipment_id
  ) x
  JOIN public.courier_shipments cs ON cs.id = x.shipment_id
  JOIN public.orders o ON o.id = cs.original_order_id
  WHERE x.nulls > 0
     OR abs(x.gross - greatest(0::numeric, x.final_price - coalesce(o.shipping_fee, 0))) > 0.011;

  IF v_bad > 0 THEN
    RAISE EXCEPTION 'gross_amount does not reconcile for % of % shipments', v_bad, v_shipments;
  END IF;
END;
$$;