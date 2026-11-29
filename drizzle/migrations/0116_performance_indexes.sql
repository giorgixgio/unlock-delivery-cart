CREATE INDEX IF NOT EXISTS idx_orders_onway_tracking
  ON public.orders (onway_tracking)
  WHERE onway_tracking IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_order_events_type_created
  ON public.order_events (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_courier_shipments_last_seen_at
  ON public.courier_shipments (last_seen_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_courier_shipments_status_changed
  ON public.courier_shipments (current_courier_status, status_changed_at)
  WHERE is_return = false;

CREATE INDEX IF NOT EXISTS idx_products_handle
  ON public.products (handle);