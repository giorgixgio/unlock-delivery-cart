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
    PERFORM pg_advisory_xact_lock(pg_catalog.hashtext('new-year-bundle:3-nivti-29')::bigint);
    IF public.new_year_bundle_order_count(CASE WHEN TG_OP = 'UPDATE' THEN NEW.id ELSE NULL END) >= 107 THEN
      RAISE EXCEPTION 'NEW_YEAR_BUNDLE_SOLD_OUT';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
