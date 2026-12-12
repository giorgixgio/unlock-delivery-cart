DROP TRIGGER IF EXISTS orders_new_year_bundle_cap ON public.orders;
DROP FUNCTION IF EXISTS public.enforce_new_year_bundle_cap();