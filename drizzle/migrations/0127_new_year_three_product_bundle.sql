CREATE OR REPLACE FUNCTION public.new_year_bundle_order_count(p_exclude_order_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.orders o
  WHERE coalesce(o.tags, '{}') @> ARRAY['landing:3-nivti-29']::text[]
    AND coalesce(o.status, '') NOT IN ('canceled', 'cancelled')
    AND (p_exclude_order_id IS NULL OR o.id <> p_exclude_order_id)
    AND NOT public.is_test_order(o.id)
$$;

REVOKE ALL ON FUNCTION public.new_year_bundle_order_count(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.new_year_bundle_order_count(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.new_year_bundle_status()
RETURNS TABLE(offer_cap integer, order_count integer, remaining integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 107, public.new_year_bundle_order_count(),
         greatest(0, 107 - public.new_year_bundle_order_count())
$$;

REVOKE ALL ON FUNCTION public.new_year_bundle_status() FROM public;
GRANT EXECUTE ON FUNCTION public.new_year_bundle_status() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_new_year_bundle_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(NEW.tags, '{}') @> ARRAY['landing:3-nivti-29']::text[]
     AND coalesce(NEW.status, '') NOT IN ('canceled', 'cancelled')
     AND NOT coalesce(NEW.tags, '{}') @> ARRAY['test_sku']::text[]
     AND (TG_OP = 'INSERT' OR NOT public.is_test_order(NEW.id))
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.tags IS DISTINCT FROM NEW.tags) THEN
    PERFORM pg_advisory_xact_lock(public.hashtext('new-year-bundle:3-nivti-29')::bigint);
    IF public.new_year_bundle_order_count(CASE WHEN TG_OP = 'UPDATE' THEN NEW.id ELSE NULL END) >= 107 THEN
      RAISE EXCEPTION 'NEW_YEAR_BUNDLE_SOLD_OUT';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_new_year_bundle_cap
BEFORE INSERT OR UPDATE OF status, tags ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enforce_new_year_bundle_cap();

INSERT INTO public.product_landing_config (
  product_handle, landing_variant, landing_config,
  landing_use_cod_modal, landing_bypass_min_cart, landing_upsell_enabled
)
VALUES (
  '3-nivti-29', 'new-year-bundle', '{"new_year_bundle":{"hero_image":""}}'::jsonb,
  true, true, false
)
ON CONFLICT (product_handle) DO NOTHING;
