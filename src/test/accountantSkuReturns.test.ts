import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
    CREATE FUNCTION public.is_accountant_or_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE TABLE products(id uuid, sku text, title text, created_at timestamptz DEFAULT now());
    CREATE TABLE order_items(order_id uuid, product_id uuid, sku text, title text, quantity int, is_gift boolean);
    CREATE TABLE accountant_gift_items(code text, is_active boolean);
    INSERT INTO accountant_gift_items VALUES ('gift-only',true);
    CREATE TABLE courier_shipments(id uuid, original_order_id uuid, sku text, comment_items jsonb,
      derived_state text, final_status_date timestamptz, is_return boolean DEFAULT false);
    CREATE FUNCTION public._accountant_lines(date,date,text,text,text)
    RETURNS TABLE(sku text,title text,qty int,shipment_id uuid,attributed_amount numeric,is_gift boolean,gross_amount numeric,payout_date date)
    LANGUAGE sql AS $$ SELECT 'stikeri','Sticker',3,'00000000-0000-0000-0000-000000000001'::uuid,31::numeric,false,37::numeric,current_date-1 $$;
    CREATE FUNCTION public._accountant_failed_shipments(p_from date,p_to date,text,text,text)
    RETURNS TABLE(shipment_id uuid,failed_fee numeric,payout_date date)
    LANGUAGE sql AS $$ SELECT id,6::numeric,current_date+1 FROM courier_shipments
      WHERE derived_state='FAILED_FINAL' AND NOT is_return
      AND final_status_date >= (p_from::timestamp AT TIME ZONE 'Asia/Tbilisi')
      AND final_status_date < ((p_to+1)::timestamp AT TIME ZONE 'Asia/Tbilisi') $$;
    INSERT INTO courier_shipments(id,original_order_id,sku,derived_state,final_status_date) VALUES
      ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000a1',null,'FAILED_FINAL','2026-12-10 20:00:00+00'),
      ('00000000-0000-0000-0000-0000000000f2',null,'stikeri','FAILED_FINAL','2026-12-11 19:59:59+00'),
      ('00000000-0000-0000-0000-0000000000f3',null,'stikeri','FAILED_FINAL','2026-12-11 20:00:00+00'),
      ('00000000-0000-0000-0000-0000000000f4',null,'stikeri','IN_TRANSIT','2026-12-11 10:00:00+00'),
      ('00000000-0000-0000-0000-0000000000f5','00000000-0000-0000-0000-0000000000a5',null,'FAILED_FINAL','2026-12-11 10:00:00+00');
    INSERT INTO order_items VALUES
      ('00000000-0000-0000-0000-0000000000a1',null,'stikeri','Sticker',3,false),
      ('00000000-0000-0000-0000-0000000000a1',null,'stikeri','Sticker',1,false),
      ('00000000-0000-0000-0000-0000000000a5',null,'stikeri','Gift sticker',1,true);
    INSERT INTO courier_shipments(id,sku,comment_items,derived_state,final_status_date) VALUES
      ('00000000-0000-0000-0000-0000000000f6','002','[{"code":"002"},{"code":"stikeri"},{"code":"stikeri"}]','FAILED_FINAL','2026-12-13 10:00:00+00');`);
  await db.exec(readFileSync('drizzle/migrations/0123_accountant_return_comment_skus.sql','utf8'));
}, 30000);
afterAll(async () => { await db?.close(); });
const report = async (from = '2026-12-11', to = '2026-12-11') => {
  const result = await db.query<{ report: { rows: { returned_count: number; units_sold: number; gross_amount: number; avg_selling_price: number }[]; total_net_payout: number } }>(
    'SELECT accountant_by_sku($1::date,$2::date) AS report', [from,to]);
  return result.rows[0].report;
};
it('counts final declines in the selected Tbilisi day, once per shipment rather than per unit/line', async () => {
  expect((await report()).rows[0].returned_count).toBe(2);
});
it('excludes in-transit shipments and gift-only items even when the same SKU is also sold', async () => {
  expect((await report('2026-12-11','2026-12-12')).rows[0].returned_count).toBe(3);
});
it('includes final declines with future fee dates without changing paid revenue or selling price', async () => {
  const result = await report();
  expect(result.rows[0].returned_count).toBe(2);
  expect(result.total_net_payout).toBe(31);
  expect(result.rows[0].gross_amount).toBe(37);
  expect(result.rows[0].avg_selling_price).toBe(12.33);
  expect(result.rows[0].units_sold).toBe(3);
});
it('excludes final declines outside the selected period', async () => {
  expect((await report('2026-12-09','2026-12-10')).rows[0].returned_count).toBe(0);
});
it('counts each comment product once when an imported parcel also has a different shipment SKU', async () => {
  expect((await report('2026-12-13','2026-12-13')).rows[0].returned_count).toBe(1);
});
