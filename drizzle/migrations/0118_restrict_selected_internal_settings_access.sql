ALTER POLICY "Anyone can read site_settings" ON public.site_settings TO anon, authenticated USING (key IN ('logo_url_bigmart', 'logo_url_trendmart', 'minimum_product_quantity', 'landing_upsells_enabled'));

ALTER POLICY "Anyone can read product_stats" ON public.product_stats TO authenticated USING (public.is_active_admin(auth.uid()));

ALTER POLICY "cq settings admin update" ON public.call_queue_settings USING (EXISTS (SELECT 1 FROM public.admin_users au WHERE lower(au.email) = lower(coalesce(auth.jwt()->>'email', '')) AND au.role = 'admin' AND au.is_active)) WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users au WHERE lower(au.email) = lower(coalesce(auth.jwt()->>'email', '')) AND au.role = 'admin' AND au.is_active));