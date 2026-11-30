CREATE OR REPLACE FUNCTION public.admin_order_counts(p_store text DEFAULT 'ALL', p_order_ids uuid[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.is_active_admin(auth.uid()) THEN RAISE EXCEPTION 'Orders access required' USING ERRCODE='42501'; END IF;
  IF p_store NOT IN ('ALL','A','B') OR p_store IS NULL THEN RAISE EXCEPTION 'Invalid store'; END IF;
  WITH sku_products AS MATERIALIZED (
    SELECT DISTINCT ON (lower(btrim(sku))) lower(btrim(sku)) AS sku_key, warehouse
    FROM public.products WHERE sku IS NOT NULL ORDER BY lower(btrim(sku)), id
  ), store_orders AS MATERIALIZED (
    SELECT i.order_id FROM public.order_items i
    LEFT JOIN public.products p ON p.id=i.product_id
    LEFT JOIN sku_products s ON p.id IS NULL AND s.sku_key=lower(btrim(i.sku))
    WHERE p_store <> 'ALL' AND coalesce(p.warehouse,s.warehouse,'B')=p_store
    GROUP BY i.order_id
  ), scoped AS (
    SELECT o.*,
      (o.is_fulfilled=false AND o.status NOT IN ('merged','canceled','returned','return_review','shipped','delivered','packed')
        AND (o.status IN ('new','on_hold','pending_bump') OR o.is_confirmed=false OR o.review_required=true)) AS in_review,
      (o.status='confirmed' AND o.is_confirmed=true AND o.review_required=false AND o.is_fulfilled=false) AS in_ready,
      (o.is_fulfilled=true AND o.status NOT IN ('canceled','returned','merged')) AS in_fulfilled
    FROM public.orders o
    WHERE NOT (o.tags @> '{test_sku}'::text[])
      AND (p_order_ids IS NULL OR o.id=ANY(p_order_ids))
      AND (p_store='ALL' OR o.id IN (SELECT order_id FROM store_orders)
        OR (p_store='B' AND NOT EXISTS (SELECT 1 FROM public.order_items i WHERE i.order_id=o.id)))
  ), classified AS (
    SELECT *, CASE
      WHEN support_hold=true THEN 'held'
      WHEN call_outcome='callback' AND next_call_after > now() THEN 'scheduled'
      WHEN call_outcome='callback' THEN 'due'
      WHEN coalesce(call_attempt_count,0)=0 AND operator_viewed_at IS NULL THEN 'untouched'
      WHEN coalesce(call_attempt_count,0)=0 THEN 'opened'
      WHEN coalesce(call_attempt_count,0)>0 THEN 'retry'
      ELSE 'other' END AS review_category
    FROM scoped
  )
  SELECT jsonb_build_object(
    'review',count(*) FILTER (WHERE in_review),
    'ready',count(*) FILTER (WHERE in_ready),
    'fulfilled',count(*) FILTER (WHERE in_fulfilled),
    'returns',count(*) FILTER (WHERE status='return_review'),
    'breakdown',jsonb_build_object(
      'untouched',count(*) FILTER (WHERE in_review AND review_category='untouched'),
      'opened',count(*) FILTER (WHERE in_review AND review_category='opened'),
      'retry',count(*) FILTER (WHERE in_review AND review_category='retry'),
      'due',count(*) FILTER (WHERE in_review AND review_category='due'),
      'scheduled',count(*) FILTER (WHERE in_review AND review_category='scheduled'),
      'held',count(*) FILTER (WHERE in_review AND review_category='held'),
      'other',count(*) FILTER (WHERE in_review AND review_category='other')
    )) INTO result FROM classified;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_order_counts(text,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_order_counts(text,uuid[]) TO authenticated, service_role;
COMMENT ON FUNCTION public.admin_order_counts(text,uuid[]) IS 'One consistent Orders snapshot; existing Orders admin access; optional IDs only narrow the scope. Under Review categories are mutually exclusive; counts are orders, not grouped phone rows.';