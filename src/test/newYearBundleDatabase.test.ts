import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { resolve } from "node:path";

const migrations = [
  "drizzle/migrations/0127_new_year_three_product_bundle.sql",
  "drizzle/migrations/0128_fix_new_year_bundle_advisory_lock.sql",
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

describe("New Year bundle database cap", () => {
  it("stops at 107, releases cancelled bundles, ignores tests and permits existing-order updates", async () => {
    const db = await database();
    try {
      await db.exec(`INSERT INTO public.orders(tags,status) SELECT ARRAY['landing:3-nivti-29'],'new' FROM generate_series(1,107)`);
      expect((await db.query("SELECT * FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ offer_cap: 107, order_count: 107, remaining: 0 });
      await expect(db.exec(`INSERT INTO public.orders(tags,status) VALUES (ARRAY['landing:3-nivti-29'],'new')`)).rejects.toThrow("NEW_YEAR_BUNDLE_SOLD_OUT");

      await db.exec(`UPDATE public.orders SET status='confirmed' WHERE tags @> ARRAY['landing:3-nivti-29']`);
      await db.exec(`INSERT INTO public.orders(tags,status) VALUES (ARRAY['landing:3-nivti-29','test_sku'],'new'), (ARRAY['other'],'new')`);
      expect((await db.query("SELECT remaining FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ remaining: 0 });

      await db.exec(`UPDATE public.orders SET status='canceled' WHERE id=(SELECT id FROM public.orders WHERE tags @> ARRAY['landing:3-nivti-29'] AND NOT tags @> ARRAY['test_sku'] LIMIT 1)`);
      expect((await db.query("SELECT order_count,remaining FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ order_count: 106, remaining: 1 });
      await db.exec(`INSERT INTO public.orders(tags,status) VALUES (ARRAY['landing:3-nivti-29'],'new')`);
      expect((await db.query("SELECT remaining FROM public.new_year_bundle_status()")).rows[0]).toMatchObject({ remaining: 0 });
    } finally {
      await db.close();
    }
  }, 30_000);
});
