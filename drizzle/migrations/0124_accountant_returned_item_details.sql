CREATE OR REPLACE FUNCTION public._accountant_returned_lines(
  p_from date,
  p_to date,
  p_store text DEFAULT 'all'::text,
  p_source text DEFAULT 'all'::text,
  p_sku_search text DEFAULT NULL::text
)
RETURNS TABLE (
  shipment_id uuid,
  event_date date,
  payout_date date,
  tracking_number text,
  order_number text,
  store text,
  source text,
  sku text,
  title text,
  qty integer,
  failed_fee numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH failed AS MATERIALIZED (
    SELECT f.shipment_id, f.event_date, f.payout_date, f.store, f.source, f.failed_fee,
      cs.original_order_id, cs.tracking_number, cs.order_number AS shipment_order_number,
      cs.sku AS cs_sku, cs.quantity AS cs_qty, cs.comment_items
    FROM public._accountant_failed_shipments(p_from, p_to, p_store, p_source, p_sku_search) f
    JOIN public.courier_shipments cs ON cs.id = f.shipment_id
  ),
  active_gift_codes AS (
    SELECT lower(trim(code)) AS code_key
    FROM public.accountant_gift_items
    WHERE is_active = true
  ),
  item_lines AS (
    SELECT f.shipment_id, f.event_date, f.payout_date, f.tracking_number,
      coalesce(nullif(trim(f.shipment_order_number), ''), o.public_order_number, '') AS order_number,
      f.store, f.source,
      coalesce(prod.sku, nullif(trim(oi.sku), ''), 'UNKNOWN') AS sku,
      coalesce(nullif(trim(prod.title), ''), nullif(trim(oi.title), ''), 'Unknown SKU') AS title,
      greatest(1, coalesce(oi.quantity, 1)) AS qty,
      f.failed_fee
    FROM failed f
    LEFT JOIN public.orders o ON o.id = f.original_order_id
    JOIN public.order_items oi ON oi.order_id = f.original_order_id
      AND NOT coalesce(oi.is_gift, false)
      AND lower(trim(coalesce(oi.sku, ''))) NOT IN (SELECT code_key FROM active_gift_codes)
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title FROM public.products p
      WHERE (oi.product_id IS NOT NULL AND p.id = oi.product_id)
        OR (oi.product_id IS NULL AND nullif(trim(coalesce(oi.sku, '')), '') IS NOT NULL
          AND (lower(trim(p.sku)) = lower(trim(oi.sku))
            OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(oi.sku))))
      ORDER BY (oi.product_id IS NOT NULL AND p.id = oi.product_id) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON true
  ),
  comment_lines AS (
    SELECT f.shipment_id, f.event_date, f.payout_date, f.tracking_number,
      coalesce(nullif(trim(f.shipment_order_number), ''), o.public_order_number, '') AS order_number,
      f.store, f.source, trim(el.val->>'code') AS raw_code,
      greatest(1, coalesce(nullif(regexp_replace(coalesce(el.val->>'qty', '1'), '[^0-9]', '', 'g'), '')::int, 1)) AS qty,
      f.failed_fee
    FROM failed f
    LEFT JOIN public.orders o ON o.id = f.original_order_id
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(f.comment_items) = 'array' THEN f.comment_items ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS el(val, ord)
    WHERE NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = f.original_order_id)
      AND nullif(trim(coalesce(el.val->>'code', '')), '') IS NOT NULL
      AND lower(trim(el.val->>'code')) NOT IN (SELECT code_key FROM active_gift_codes)
      AND lower(trim(el.val->>'code')) NOT IN (
        'exact_sku_match', 'low_confidence_address', 'address_too_short', 'sku_overlap',
        'same_cookie', 'same_phone', 'same_address', 'rapid_reorder'
      )
  ),
  comment_resolved AS (
    SELECT c.shipment_id, c.event_date, c.payout_date, c.tracking_number, c.order_number,
      c.store, c.source, coalesce(prod.sku, c.raw_code) AS sku,
      coalesce(nullif(trim(prod.title), ''), 'Unknown SKU') AS title, c.qty, c.failed_fee
    FROM comment_lines c
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title FROM public.products p
      WHERE lower(trim(p.sku)) = lower(trim(c.raw_code))
        OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(c.raw_code))
      ORDER BY (lower(trim(p.sku)) = lower(trim(c.raw_code))) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON true
  ),
  fallback_lines AS (
    SELECT f.shipment_id, f.event_date, f.payout_date, f.tracking_number,
      coalesce(nullif(trim(f.shipment_order_number), ''), o.public_order_number, '') AS order_number,
      f.store, f.source, coalesce(nullif(trim(f.cs_sku), ''), 'UNKNOWN') AS raw_code,
      greatest(1, coalesce(f.cs_qty, 1)) AS qty, f.failed_fee
    FROM failed f
    LEFT JOIN public.orders o ON o.id = f.original_order_id
    WHERE NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = f.original_order_id)
      AND NOT EXISTS (SELECT 1 FROM comment_lines c WHERE c.shipment_id = f.shipment_id)
  ),
  fallback_resolved AS (
    SELECT f.shipment_id, f.event_date, f.payout_date, f.tracking_number, f.order_number,
      f.store, f.source, coalesce(prod.sku, f.raw_code) AS sku,
      coalesce(nullif(trim(prod.title), ''), 'Unknown SKU') AS title, f.qty, f.failed_fee
    FROM fallback_lines f
    LEFT JOIN LATERAL (
      SELECT p.sku, p.title FROM public.products p
      WHERE lower(trim(p.sku)) = lower(trim(f.raw_code))
        OR lower(trim(p.sku)) = 'g888-t4656-' || lower(trim(f.raw_code))
      ORDER BY (lower(trim(p.sku)) = lower(trim(f.raw_code))) DESC, p.created_at DESC
      LIMIT 1
    ) prod ON f.raw_code <> 'UNKNOWN'
  ),
  all_lines AS (
    SELECT * FROM item_lines
    UNION ALL SELECT * FROM comment_resolved
    UNION ALL SELECT * FROM fallback_resolved
  )
  SELECT a.shipment_id, a.event_date, a.payout_date, a.tracking_number, a.order_number,
    a.store, a.source, a.sku, max(a.title) AS title, sum(a.qty)::int AS qty, max(a.failed_fee) AS failed_fee
  FROM all_lines a
  GROUP BY a.shipment_id, a.event_date, a.payout_date, a.tracking_number, a.order_number,
    a.store, a.source, a.sku
$function$;

REVOKE ALL ON FUNCTION public._accountant_returned_lines(date,date,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._accountant_returned_lines(date,date,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.accountant_returned_items(
  p_from date,
  p_to date,
  p_group_by text DEFAULT 'day'::text,
  p_period_key text DEFAULT NULL::text,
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
  v_group text := lower(coalesce(p_group_by, 'day'));
  v_rows jsonb;
  v_total int;
BEGIN
  IF NOT public.is_accountant_or_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  WITH lines AS MATERIALIZED (
    SELECT * FROM public._accountant_returned_lines(p_from, p_to, p_store, p_source, p_sku_search)
  ),
  shipments AS (
    SELECT l.shipment_id, l.event_date, l.payout_date, l.tracking_number, l.order_number,
      l.store, l.source,
      string_agg(l.sku || ' ×' || l.qty::text, ', ' ORDER BY l.sku) AS skus_summary,
      string_agg(l.title, '; ' ORDER BY l.sku) AS titles_summary,
      sum(l.qty)::int AS units,
      max(l.failed_fee) AS failed_fee
    FROM lines l
    GROUP BY l.shipment_id, l.event_date, l.payout_date, l.tracking_number, l.order_number, l.store, l.source
  ),
  period_rows AS (
    SELECT s.*,
      CASE v_group
        WHEN 'week' THEN to_char(date_trunc('week', s.event_date::timestamp)::date, 'YYYY-MM-DD')
        WHEN 'month' THEN to_char(date_trunc('month', s.event_date::timestamp)::date, 'YYYY-MM')
        WHEN 'payout_date' THEN to_char(s.payout_date, 'YYYY-MM-DD')
        ELSE to_char(s.event_date, 'YYYY-MM-DD')
      END AS period_key
    FROM shipments s
  ),
  selected AS (
    SELECT * FROM period_rows
    WHERE nullif(trim(coalesce(p_period_key, '')), '') IS NULL OR period_key = p_period_key
  )
  SELECT count(*)::int,
    coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'shipment_id', s.shipment_id,
        'event_date', s.event_date,
        'payout_date', s.payout_date,
        'tracking_number', s.tracking_number,
        'order_number', s.order_number,
        'store', s.store,
        'source', s.source,
        'skus_summary', s.skus_summary,
        'titles_summary', s.titles_summary,
        'units', s.units,
        'failed_fee', s.failed_fee
      ) ORDER BY s.event_date DESC, s.tracking_number DESC)
      FROM selected s
    ), '[]'::jsonb)
  INTO v_total, v_rows;

  RETURN jsonb_build_object('total_count', v_total, 'rows', v_rows);
END;
$function$;

REVOKE ALL ON FUNCTION public.accountant_returned_items(date,date,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accountant_returned_items(date,date,text,text,text,text,text) TO authenticated, service_role;

DROP FUNCTION public.accountant_sales(date,date,text,text,text,text,text,integer,integer);

CREATE FUNCTION public.accountant_sales(
  p_from date,
  p_to date,
  p_store text DEFAULT 'all'::text,
  p_source text DEFAULT 'all'::text,
  p_sku_search text DEFAULT NULL::text,
  p_sort_by text DEFAULT 'sale_date'::text,
  p_sort_dir text DEFAULT 'desc'::text,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 50,
  p_include_returned boolean DEFAULT false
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
    SELECT shipment_id::text || ':paid' AS row_key, shipment_id, sale_date, payout_date,
      tracking_number, order_number, store, source,
      string_agg(sku || ' ×' || qty::text, ', ' ORDER BY line_idx) AS skus_summary,
      string_agg(title, '; ' ORDER BY line_idx) AS titles_summary,
      sum(qty)::int AS units, onway_fee,
      round(sum(attributed_amount)::numeric, 2) AS net_payout,
      false AS is_gift, false AS is_returned
    FROM lines
    WHERE NOT is_gift
    GROUP BY shipment_id, sale_date, payout_date, tracking_number, order_number, store, source, onway_fee
  ),
  gift_rows AS (
    SELECT shipment_id::text || ':gift:' || sku AS row_key, shipment_id, sale_date, payout_date,
      tracking_number, order_number, store, source,
      sku || ' ×' || sum(qty)::text AS skus_summary, max(title) AS titles_summary,
      sum(qty)::int AS units,
      CASE WHEN EXISTS (SELECT 1 FROM lines l2 WHERE l2.shipment_id = lines.shipment_id AND NOT l2.is_gift)
        THEN NULL::numeric ELSE onway_fee END AS onway_fee,
      round(sum(attributed_amount)::numeric, 2) AS net_payout,
      true AS is_gift, false AS is_returned
    FROM lines
    WHERE is_gift
    GROUP BY shipment_id, sale_date, payout_date, tracking_number, order_number, store, source, onway_fee, sku
  ),
  returned_rows AS (
    SELECT r.shipment_id::text || ':returned' AS row_key, r.shipment_id,
      r.event_date AS sale_date, r.payout_date, r.tracking_number, r.order_number, r.store, r.source,
      string_agg(r.sku || ' ×' || r.qty::text, ', ' ORDER BY r.sku) AS skus_summary,
      string_agg(r.title, '; ' ORDER BY r.sku) AS titles_summary,
      sum(r.qty)::int AS units, max(r.failed_fee) AS onway_fee,
      round((-max(r.failed_fee))::numeric, 2) AS net_payout,
      false AS is_gift, true AS is_returned
    FROM public._accountant_returned_lines(p_from, p_to, p_store, p_source, p_sku_search) r
    WHERE coalesce(p_include_returned, false)
    GROUP BY r.shipment_id, r.event_date, r.payout_date, r.tracking_number, r.order_number, r.store, r.source
  ),
  combined_rows AS (
    SELECT * FROM paid_rows
    UNION ALL SELECT * FROM gift_rows
    UNION ALL SELECT * FROM returned_rows
  ),
  counted AS (SELECT count(*)::int AS cnt FROM combined_rows),
  paged AS (
    SELECT * FROM combined_rows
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
      sale_date DESC, tracking_number DESC, is_returned ASC, is_gift ASC, skus_summary ASC
    LIMIT v_limit OFFSET v_offset
  )
  SELECT (SELECT cnt FROM counted),
    coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM paged p), '[]'::jsonb)
  INTO v_total, v_rows;

  RETURN jsonb_build_object('total_count', v_total, 'rows', v_rows);
END;
$function$;

REVOKE ALL ON FUNCTION public.accountant_sales(date,date,text,text,text,text,text,integer,integer,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accountant_sales(date,date,text,text,text,text,text,integer,integer,boolean) TO authenticated, service_role;
