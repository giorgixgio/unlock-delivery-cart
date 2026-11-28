CREATE OR REPLACE FUNCTION public.product_delivered_order_count(p_product_id text, p_sku text)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $function$
 SELECT count(*) FROM public.orders o
 WHERE o.id IN (SELECT i.order_id FROM public.order_items i WHERE i.product_id = p_product_id OR (p_sku <> '' AND i.sku = p_sku))
 AND NOT coalesce(o.is_return, false)
 AND o.status NOT IN ('canceled','cancelled','merged')
 AND NOT public.is_test_order(o.id)
 AND public.order_is_delivered(o.id);
$function$;
REVOKE ALL ON FUNCTION public.product_delivered_order_count(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_delivered_order_count(text,text) TO anon, authenticated, service_role;