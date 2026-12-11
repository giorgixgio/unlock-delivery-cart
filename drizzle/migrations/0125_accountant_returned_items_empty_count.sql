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
  SELECT (SELECT count(*)::int FROM selected),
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
