import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { resolve } from "node:path";

const migrations = [
  "drizzle/migrations/0127_new_year_three_product_bundle.sql",
  "drizzle/migrations/0128_fix_new_year_bundle_advisory_lock.sql",
  "drizzle/migrations/0129_remove_new_year_bundle_cap.sql",
].map((path) => resolve(process.cwd(), path));

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tags text[], status text);
    CREATE TABLE public.order_items (order_id uuid, sku text);
    CREATE TABLE public.product_landing_config (
      product_handle text UNIQUE, landing_variant text, landing_config jsonb,
      landing_use_cod_modal boolean, landing_bypass_min_cart boolean, landing_upsell_enabled boolean
    );
    CREATE FUNCTION public.is_test_order(p_order_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.orders o WHERE o.id=p_order_id AND coalesce(o.tags,'{}') @> ARRAY['test_sku'])
        OR EXISTS (SELECT 1 FROM public.order_items i WHERE i.order_id=p_order_id AND i.sku LIKE 'test%')
    $$;
  `);
  for (const path of migrations) await db.exec(await readFile(path, "utf8"));
  return db;
}

describe("New Year bundle has no sales ceiling", () => {
  it("drops the blocking trigger so bundle orders are never rejected by count", async () => {
    const db = await database();
    try {
      const triggers = await db.query(
        "SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = 'orders_new_year_bundle_cap' AND NOT tgisinternal",
      );
      expect(triggers.rows[0]).toMatchObject({ n: 0 });
    } finally {
      await db.close();
    }
  }, 30_000);

  it("keeps accepting bundle orders past the old 107 limit and still counts real ones", async () => {
    const db = await database();
    try {
      await db.exec(`INSERT INTO public.orders(tags,status) SELECT ARRAY['landing:3-nivti-29'],'new' FROM generate_series(1,110)`);
      expect((await db.query("SELECT order_count FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ order_count: 110 });

      await db.exec(`UPDATE public.orders SET status='canceled' WHERE id=(SELECT id FROM public.orders WHERE tags @> ARRAY['landing:3-nivti-29'] LIMIT 1)`);
      await db.exec(`INSERT INTO public.orders(tags,status) VALUES (ARRAY['landing:3-nivti-29','test_sku'],'new'), (ARRAY['other'],'new')`);
      expect((await db.query("SELECT order_count FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ order_count: 109 });

      await db.exec(`INSERT INTO public.orders(tags,status) VALUES (ARRAY['landing:3-nivti-29'],'new')`);
      expect((await db.query("SELECT order_count FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ order_count: 110 });
    } finally {
      await db.close();
    }
  }, 30_000);
});
