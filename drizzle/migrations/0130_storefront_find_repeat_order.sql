CREATE OR REPLACE FUNCTION public.storefront_find_repeat_order(p_phone text, p_skus text[], p_cookie_hash text DEFAULT NULL)
 RETURNS TABLE(order_id uuid, order_number text, created_at timestamp with time zone, stage text, tracking_token text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_last9 text;
  v_skus text[];
  r record;
BEGIN
  v_last9 := right(regexp_replace(coalesce(p_phone,''), '[^0-9]', '', 'g'), 9);
  SELECT array_agg(DISTINCT s) INTO v_skus FROM unnest(coalesce(p_skus, '{}'::text[])) s WHERE coalesce(s,'') <> '';
  IF length(v_last9) < 9 OR v_skus IS NULL THEN
    RETURN;
  END IF;

  SELECT o.id, o.public_order_number AS num, o.created_at AS ts, o.cookie_id_hash, o.tracking_token AS token,
         (o.status = 'delivered' OR o.courier_status = 'ჩაბარებული' OR o.onway_last_status = 'ჩაბარებული') AS delivered
    INTO r
  FROM public.orders o
  WHERE o.phone_last9 = v_last9
    AND o.created_at > now() - interval '30 days'
    AND coalesce(o.status,'') IN ('new','pending_details','confirmed','on_hold','shipped','delivered')
    AND NOT coalesce(o.is_return, false)
    AND coalesce(o.courier_status,'') NOT IN ('არ ჩაბარდა/დასრულებული','შეკვეთის გაუქმება')
    AND coalesce(o.onway_last_status,'') NOT IN ('არ ჩაბარდა/დასრულებული','შეკვეთის გაუქმება')
    AND NOT EXISTS (
      SELECT 1 FROM unnest(v_skus) s
      WHERE NOT EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = o.id AND oi.sku = s)
    )
  ORDER BY o.created_at DESC
  LIMIT 1;

  IF r.id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.duplicate_block_events (phone_normalized, sku, existing_order_id)
  VALUES (v_last9, v_skus[1], r.id);

  order_id := r.id;
  order_number := r.num;
  created_at := r.ts;
  stage := CASE WHEN r.delivered THEN 'delivered' ELSE 'active' END;
  tracking_token := CASE WHEN coalesce(p_cookie_hash,'') <> '' AND r.cookie_id_hash = p_cookie_hash THEN r.token ELSE NULL END;
  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION public.storefront_find_repeat_order(text, text[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.storefront_find_repeat_order(text, text[], text) TO anon, authenticated, service_role;