CREATE OR REPLACE FUNCTION public.product_delivered_order_count(p_product_id text, p_sku text)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $function$
 WITH candidates AS MATERIALIZED (
 SELECT o.id FROM public.orders o
 WHERE o.id IN (SELECT i.order_id FROM public.order_items i WHERE i.product_id = p_product_id OR (p_sku <> '' AND i.sku = p_sku))
 AND NOT coalesce(o.is_return, false)
 AND o.status NOT IN ('canceled','cancelled','merged')
 )
 SELECT count(*) FROM candidates c
 WHERE NOT public.is_test_order(c.id) AND public.order_is_delivered(c.id);
$function$;
REVOKE ALL ON FUNCTION public.product_delivered_order_count(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_delivered_order_count(text,text) TO anon, authenticated, service_role;