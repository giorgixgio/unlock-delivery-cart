-- 1. Gift items settings table (access strictly via SECURITY DEFINER RPCs)
CREATE TABLE IF NOT EXISTS public.accountant_gift_items (
  code text PRIMARY KEY,
  display_title text NOT NULL,
  unit_value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (unit_value >= 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.accountant_gift_items FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.accountant_gift_items TO service_role;

ALTER TABLE public.accountant_gift_items ENABLE ROW LEVEL SECURITY;

INSERT INTO public.accountant_gift_items (code, display_title, unit_value, is_active)
VALUES ('stikeri', 'მობილურის სტიკერი (საჩუქარი)', 0, true)
ON CONFLICT (code) DO NOTHING;

-- 2. RPCs for viewing and updating gift items
CREATE OR REPLACE FUNCTION public.accountant_list_gift_items()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'code', g.code,
          'display_title', g.display_title,
          'unit_value', g.unit_value,
          'is_active', g.is_active,
          'updated_at', g.updated_at
        )
        ORDER BY g.code ASC
      )
      FROM public.accountant_gift_items g
    ),
    '[]'::jsonb
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.accountant_list_gift_items() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accountant_list_gift_items() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.accountant_update_gift_item(
  p_code text,
  p_unit_value numeric,
  p_display_title text DEFAULT NULL,
  p_is_active boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_admin boolean;
  v_row public.accountant_gift_items%ROWTYPE;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF nullif(trim(coalesce(p_code, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Gift code is required' USING ERRCODE = '22023';
  END IF;

  IF p_unit_value IS NULL OR p_unit_value < 0 THEN
    RAISE EXCEPTION 'unit_value must be 0 or greater' USING ERRCODE = '22023';
  END IF;

  v_is_admin := public.is_active_admin(auth.uid());

  IF NOT v_is_admin AND (p_display_title IS NOT NULL OR p_is_active IS NOT NULL) THEN
    RAISE EXCEPTION 'Accountants can only edit unit_value' USING ERRCODE = '42501';
  END IF;

  UPDATE public.accountant_gift_items
  SET
    unit_value = round(p_unit_value::numeric, 2),
    display_title = CASE
      WHEN v_is_admin AND nullif(trim(coalesce(p_display_title, '')), '') IS NOT NULL
        THEN trim(p_display_title)
      ELSE display_title
    END,
    is_active = CASE
      WHEN v_is_admin AND p_is_active IS NOT NULL
        THEN p_is_active
      ELSE is_active
    END,
    updated_at = now()
  WHERE lower(trim(code)) = lower(trim(p_code))
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Gift item not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'code', v_row.code,
    'display_title', v_row.display_title,
    'unit_value', v_row.unit_value,
    'is_active', v_row.is_active,
    'updated_at', v_row.updated_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.accountant_update_gift_item(text, numeric, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accountant_update_gift_item(text, numeric, text, boolean) TO authenticated, service_role;

-- 3. Update _accountant_lines to resolve configured gift items and deduct gift amounts proportionally from paid items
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
  is_gift boolean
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
          OR lower(coalesce(cs.sender_name, '')) LIKE '%trendmart%' THEN 'TrendMart'
        WHEN lower(coalesce(cs.sender_name, '')) LIKE '%ბიგმარტ%'
          OR lower(coalesce(cs.sender_name, '')) LIKE '%bigmart%' THEN 'BigMart'
        WHEN cs.original_order_id IS NOT NULL THEN COALESCE(
          (
            SELECT CASE WHEN p.warehouse = 'A' THEN 'BigMart' ELSE 'TrendMart' END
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
      coalesce(sum(r.qty::numeric) FILTER (WHERE NOT r.is_gift) OVER (PARTITION BY r.shipment_id), 0::numeric) AS paid_qty_weight_sum
    FROM resolved r
    JOIN sku_filtered_shipments sfs ON sfs.shipment_id = r.shipment_id
  ),
  pools AS (
    SELECT
      w.*,
      CASE
        WHEN w.paid_count = 0 THEN w.net_payout
        ELSE least(w.gift_raw_sum, greatest(0::numeric, w.net_payout))
      END AS gift_pool
    FROM weighted w
  ),
  shares AS (
    SELECT
      p.*,
      (p.net_payout - p.gift_pool) AS paid_pool,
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
      rd.is_gift
    FROM rounded rd
  )
  SELECT * FROM finalized
 $q$ USING p_from, p_to, p_store, p_source, p_sku_search;
END;
$function$;

REVOKE ALL ON FUNCTION public._accountant_lines(date, date, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._accountant_lines(date, date, text, text, text) TO service_role;

-- 4. Update accountant_summary: separate gift_units KPI, exclude gifts from regular units_sold, keep all money totals unchanged
CREATE OR REPLACE FUNCTION public.accountant_summary(
  p_from date,
  p_to date,
  p_group_by text DEFAULT 'day'::text,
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
  v_kpis jsonb;
  v_periods jsonb;
  v_group text := lower(coalesce(p_group_by, 'day'));
  v_today date := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS (
    SELECT * FROM public._accountant_lines(p_from, p_to, p_store, p_source, p_sku_search)
  ),
  shipments AS (
    SELECT
      shipment_id,
      sale_date,
      payout_date,
      onway_fee,
      net_payout,
      coalesce(sum(qty) FILTER (WHERE NOT is_gift), 0)::int AS units,
      coalesce(sum(qty) FILTER (WHERE is_gift), 0)::int AS gift_units
    FROM lines
    GROUP BY shipment_id, sale_date, payout_date, onway_fee, net_payout
  ),
  failed AS (
    SELECT * FROM public._accountant_failed_shipments(p_from, p_to, p_store, p_source, p_sku_search)
  ),
  deliv_grouped AS (
    SELECT
      CASE v_group
        WHEN 'week' THEN to_char(date_trunc('week', sale_date::timestamp)::date, 'YYYY-MM-DD')
        WHEN 'month' THEN to_char(date_trunc('month', sale_date::timestamp)::date, 'YYYY-MM')
        WHEN 'payout_date' THEN to_char(payout_date, 'YYYY-MM-DD')
        ELSE to_char(sale_date, 'YYYY-MM-DD')
      END AS period_key,
      CASE v_group
        WHEN 'week' THEN to_char(date_trunc('week', sale_date::timestamp)::date, 'YYYY-MM-DD')
          || ' .. ' || to_char((date_trunc('week', sale_date::timestamp)::date + 6), 'YYYY-MM-DD')
        WHEN 'month' THEN to_char(date_trunc('month', sale_date::timestamp)::date, 'YYYY-MM')
        WHEN 'payout_date' THEN to_char(payout_date, 'YYYY-MM-DD')
        ELSE to_char(sale_date, 'YYYY-MM-DD')
      END AS period_label,
      count(*)::int AS orders,
      coalesce(sum(units), 0)::int AS units,
      coalesce(sum(gift_units), 0)::int AS gift_units,
      round(coalesce(sum(coalesce(onway_fee, 0)), 0)::numeric, 2) AS onway_fees,
      round(coalesce(sum(net_payout), 0)::numeric, 2) AS deliv_net
    FROM shipments
    GROUP BY 1, 2
  ),
  failed_grouped AS (
    SELECT
      CASE v_group
        WHEN 'week' THEN to_char(date_trunc('week', event_date::timestamp)::date, 'YYYY-MM-DD')
        WHEN 'month' THEN to_char(date_trunc('month', event_date::timestamp)::date, 'YYYY-MM')
        WHEN 'payout_date' THEN to_char(payout_date, 'YYYY-MM-DD')
        ELSE to_char(event_date, 'YYYY-MM-DD')
      END AS period_key,
      CASE v_group
        WHEN 'week' THEN to_char(date_trunc('week', event_date::timestamp)::date, 'YYYY-MM-DD')
          || ' .. ' || to_char((date_trunc('week', event_date::timestamp)::date + 6), 'YYYY-MM-DD')
        WHEN 'month' THEN to_char(date_trunc('month', event_date::timestamp)::date, 'YYYY-MM')
        WHEN 'payout_date' THEN to_char(payout_date, 'YYYY-MM-DD')
        ELSE to_char(event_date, 'YYYY-MM-DD')
      END AS period_label,
      count(*)::int AS failed_orders,
      round(coalesce(sum(failed_fee), 0)::numeric, 2) AS failed_fees
    FROM failed
    GROUP BY 1, 2
  ),
  combined AS (
    SELECT
      coalesce(d.period_key, f.period_key) AS period_key,
      coalesce(d.period_label, f.period_label) AS period_label,
      coalesce(d.orders, 0)::int AS orders,
      coalesce(d.units, 0)::int AS units,
      coalesce(d.gift_units, 0)::int AS gift_units,
      coalesce(d.onway_fees, 0)::numeric AS onway_fees,
      coalesce(f.failed_orders, 0)::int AS failed_orders,
      coalesce(f.failed_fees, 0)::numeric AS failed_fees,
      round((coalesce(d.deliv_net, 0) - coalesce(f.failed_fees, 0))::numeric, 2) AS net_payout,
      CASE
        WHEN v_group = 'payout_date' THEN (coalesce(d.period_key, f.period_key)::date > v_today)
        ELSE false
      END AS is_pending
    FROM deliv_grouped d
    FULL OUTER JOIN failed_grouped f ON f.period_key = d.period_key
    ORDER BY 1 ASC
  ),
  kpi_deliv AS (
    SELECT
      count(*)::int AS delivered_orders,
      coalesce(sum(units), 0)::int AS units_sold,
      coalesce(sum(gift_units), 0)::int AS gift_units,
      round(coalesce(sum(coalesce(onway_fee, 0)), 0)::numeric, 2) AS onway_fees,
      round(coalesce(sum(net_payout) FILTER (WHERE payout_date <= v_today), 0)::numeric, 2) AS paid_deliv_net,
      round(coalesce(sum(net_payout) FILTER (WHERE payout_date > v_today), 0)::numeric, 2) AS pending_deliv_net,
      CASE WHEN count(*) > 0 THEN round((sum(net_payout) / count(*))::numeric, 2) ELSE 0 END AS avg_net_payout
    FROM shipments
  ),
  kpi_failed AS (
    SELECT
      count(*)::int AS failed_orders,
      round(coalesce(sum(failed_fee), 0)::numeric, 2) AS failed_delivery_fees,
      round(coalesce(sum(failed_fee) FILTER (WHERE payout_date <= v_today), 0)::numeric, 2) AS paid_failed_fees,
      round(coalesce(sum(failed_fee) FILTER (WHERE payout_date > v_today), 0)::numeric, 2) AS pending_failed_fees
    FROM failed
  )
  SELECT
    jsonb_build_object(
      'delivered_orders', kd.delivered_orders,
      'units_sold', kd.units_sold,
      'gift_units', kd.gift_units,
      'onway_fees', kd.onway_fees,
      'failed_orders', kf.failed_orders,
      'failed_delivery_fees', kf.failed_delivery_fees,
      'net_payout', round((kd.paid_deliv_net - kf.paid_failed_fees)::numeric, 2),
      'pending_payout', round((kd.pending_deliv_net - kf.pending_failed_fees)::numeric, 2),
      'avg_net_payout', kd.avg_net_payout
    ),
    coalesce(
      (SELECT jsonb_agg(to_jsonb(c) ORDER BY c.period_key ASC) FROM combined c),
      '[]'::jsonb
    )
  INTO v_kpis, v_periods
  FROM kpi_deliv kd, kpi_failed kf;

  RETURN jsonb_build_object('kpis', v_kpis, 'periods', v_periods);
END;
$function$;

-- 5. Update accountant_sales: gift codes appear as their own line with is_gift = true, amount = unit_value * qty, onway_fee = null
CREATE OR REPLACE FUNCTION public.accountant_sales(
  p_from date,
  p_to date,
  p_store text DEFAULT 'all'::text,
  p_source text DEFAULT 'all'::text,
  p_sku_search text DEFAULT NULL::text,
  p_sort_by text DEFAULT 'sale_date'::text,
  p_sort_dir text DEFAULT 'desc'::text,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total int;
  v_rows jsonb;
  v_limit int := greatest(1, least(coalesce(p_page_size, 50), 50000));
  v_offset int := greatest(0, (greatest(1, coalesce(p_page, 1)) - 1) * v_limit);
  v_sort text := lower(coalesce(p_sort_by, 'sale_date'));
  v_dir text := CASE WHEN lower(coalesce(p_sort_dir, 'desc')) = 'asc' THEN 'asc' ELSE 'desc' END;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS (
    SELECT * FROM public._accountant_lines(p_from, p_to, p_store, p_source, p_sku_search)
  ),
  paid_rows AS (
    SELECT
      shipment_id::text || ':paid' AS row_key,
      shipment_id,
      sale_date,
      payout_date,
      tracking_number,
      order_number,
      store,
      source,
      string_agg(sku || ' ×' || qty::text, ', ' ORDER BY line_idx) AS skus_summary,
      string_agg(title, '; ' ORDER BY line_idx) AS titles_summary,
      sum(qty)::int AS units,
      onway_fee,
      round(sum(attributed_amount)::numeric, 2) AS net_payout,
      false AS is_gift
    FROM lines
    WHERE NOT is_gift
    GROUP BY shipment_id, sale_date, payout_date, tracking_number, order_number, store, source, onway_fee
  ),
  gift_rows AS (
    SELECT
      shipment_id::text || ':gift:' || sku AS row_key,
      shipment_id,
      sale_date,
      payout_date,
      tracking_number,
      order_number,
      store,
      source,
      sku || ' ×' || sum(qty)::text AS skus_summary,
      max(title) AS titles_summary,
      sum(qty)::int AS units,
      CASE
        WHEN EXISTS (SELECT 1 FROM lines l2 WHERE l2.shipment_id = lines.shipment_id AND NOT l2.is_gift)
          THEN NULL::numeric
        ELSE onway_fee
      END AS onway_fee,
      round(sum(attributed_amount)::numeric, 2) AS net_payout,
      true AS is_gift
    FROM lines
    WHERE is_gift
    GROUP BY shipment_id, sale_date, payout_date, tracking_number, order_number, store, source, onway_fee, sku
  ),
  combined_rows AS (
    SELECT * FROM paid_rows
    UNION ALL
    SELECT * FROM gift_rows
  ),
  counted AS (
    SELECT count(*)::int AS cnt FROM combined_rows
  ),
  paged AS (
    SELECT *
    FROM combined_rows
    ORDER BY
      CASE WHEN v_sort = 'sale_date' AND v_dir = 'asc' THEN sale_date END ASC,
      CASE WHEN v_sort = 'sale_date' AND v_dir = 'desc' THEN sale_date END DESC,
      CASE WHEN v_sort = 'payout_date' AND v_dir = 'asc' THEN payout_date END ASC,
      CASE WHEN v_sort = 'payout_date' AND v_dir = 'desc' THEN payout_date END DESC,
      CASE WHEN v_sort = 'tracking_number' AND v_dir = 'asc' THEN tracking_number END ASC,
      CASE WHEN v_sort = 'tracking_number' AND v_dir = 'desc' THEN tracking_number END DESC,
      CASE WHEN v_sort = 'order_number' AND v_dir = 'asc' THEN order_number END ASC,
      CASE WHEN v_sort = 'order_number' AND v_dir = 'desc' THEN order_number END DESC,
      CASE WHEN v_sort = 'store' AND v_dir = 'asc' THEN store END ASC,
      CASE WHEN v_sort = 'store' AND v_dir = 'desc' THEN store END DESC,
      CASE WHEN v_sort = 'units' AND v_dir = 'asc' THEN units END ASC,
      CASE WHEN v_sort = 'units' AND v_dir = 'desc' THEN units END DESC,
      CASE WHEN v_sort = 'onway_fee' AND v_dir = 'asc' THEN coalesce(onway_fee, -1) END ASC,
      CASE WHEN v_sort = 'onway_fee' AND v_dir = 'desc' THEN coalesce(onway_fee, -1) END DESC,
      CASE WHEN v_sort = 'net_payout' AND v_dir = 'asc' THEN net_payout END ASC,
      CASE WHEN v_sort = 'net_payout' AND v_dir = 'desc' THEN net_payout END DESC,
      sale_date DESC,
      tracking_number DESC,
      is_gift ASC,
      skus_summary ASC
    LIMIT v_limit OFFSET v_offset
  )
  SELECT
    (SELECT cnt FROM counted),
    coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM paged p), '[]'::jsonb)
  INTO v_total, v_rows;

  RETURN jsonb_build_object('total_count', v_total, 'rows', v_rows);
END;
$function$;

-- 6. Update accountant_by_sku: gift SKUs appear as their own row with is_gift = true, excluded from failed-fee deductions and regular total_units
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
  v_delivered numeric;
  v_failed numeric;
  v_today date := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS MATERIALIZED (
    SELECT l.sku, l.title, l.qty, l.shipment_id, l.attributed_amount, l.is_gift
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
      round(sum(attributed_amount)::numeric, 2) AS amount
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
    coalesce((SELECT sum(units_sold)::int FROM agg WHERE is_gift), 0)
  INTO v_rows, v_delivered, v_failed, v_total_units, v_total_gift_units;

  v_total_net := round(v_delivered - v_failed, 2);

  RETURN jsonb_build_object(
    'rows', v_rows,
    'total_units', v_total_units,
    'total_gift_units', v_total_gift_units,
    'total_delivered_payout', v_total_net,
    'pending_delivered_payout', 0,
    'paid_failed_delivery_fees', 0,
    'total_net_payout', v_total_net
  );
END;
$function$;

-- 7. Update accountant_export_line_items to include is_gift
CREATE OR REPLACE FUNCTION public.accountant_export_line_items(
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
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS (
    SELECT
      tracking_number,
      order_number,
      sale_date,
      payout_date,
      store,
      sku,
      title,
      qty,
      is_gift,
      attributed_amount
    FROM public._accountant_lines(p_from, p_to, p_store, p_source, p_sku_search)
    ORDER BY sale_date DESC, tracking_number DESC, is_gift ASC, line_idx ASC
  )
  SELECT coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) INTO v_rows FROM lines l;

  RETURN v_rows;
END;
$function$;
