import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
    CREATE FUNCTION public.is_accountant_or_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE TABLE public.products(id text, sku text, title text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.orders(id uuid, public_order_number text);
    CREATE TABLE public.order_items(order_id uuid, product_id text, sku text, title text, quantity int, is_gift boolean);
    CREATE TABLE public.accountant_gift_items(code text, is_active boolean);
    CREATE TABLE public.courier_shipments(
      id uuid, original_order_id uuid, tracking_number text, order_number text,
      sku text, quantity int, comment_items jsonb
    );
    CREATE FUNCTION public._accountant_failed_shipments(date,date,text,text,text)
    RETURNS TABLE(shipment_id uuid, event_date date, payout_date date, store text, source text, failed_fee numeric)
    LANGUAGE sql AS $$ SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-0000000000f1'::uuid, '2026-12-10'::date, '2026-12-15'::date, 'TrendMart', 'api', 6::numeric),
      ('00000000-0000-0000-0000-0000000000f2'::uuid, '2026-12-11'::date, '2026-12-15'::date, 'TrendMart', 'excel', 5::numeric),
      ('00000000-0000-0000-0000-0000000000f3'::uuid, '2026-12-12'::date, '2026-12-18'::date, 'BigMart', 'excel', 4::numeric),
      ('00000000-0000-0000-0000-0000000000f4'::uuid, '2026-12-12'::date, '2026-12-18'::date, 'TrendMart', 'api', 3::numeric)
    ) AS f(shipment_id,event_date,payout_date,store,source,failed_fee) $$;
    CREATE FUNCTION public._accountant_lines(date,date,text,text,text)
    RETURNS TABLE(
      shipment_id uuid, sale_date date, payout_date date, tracking_number text,
      order_number text, store text, source text, line_idx int, sku text, title text,
      qty int, attributed_amount numeric, is_gift boolean, onway_fee numeric
    ) LANGUAGE sql AS $$ SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-0000000000d1'::uuid, '2026-12-10'::date, '2026-12-15'::date,
        'TRKD1', '#1400', 'TrendMart', 'api', 1, 'stikeri', 'Phone Sticker', 3, 31::numeric, false, 6::numeric),
      ('00000000-0000-0000-0000-0000000000d1'::uuid, '2026-12-10'::date, '2026-12-15'::date,
        'TRKD1', '#1400', 'TrendMart', 'api', 2, 'gift-only', 'Gift', 1, 0::numeric, true, 6::numeric)
    ) AS l(shipment_id,sale_date,payout_date,tracking_number,order_number,store,source,line_idx,sku,title,qty,attributed_amount,is_gift,onway_fee)
    $$;
    CREATE FUNCTION public.accountant_sales(date,date,text,text,text,text,text,integer,integer)
    RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;

    INSERT INTO public.products VALUES
      ('p-stikeri', 'stikeri', 'Phone Sticker', now()),
      ('p-002', '002', 'Mini Camera', now());
    INSERT INTO public.accountant_gift_items VALUES ('gift-only', true);
    INSERT INTO public.orders VALUES
      ('00000000-0000-0000-0000-0000000000a1', '#1401'),
      ('00000000-0000-0000-0000-0000000000a4', '#1404');
    INSERT INTO public.order_items VALUES
      ('00000000-0000-0000-0000-0000000000a1', null, 'stikeri', 'Sticker', 3, false),
      ('00000000-0000-0000-0000-0000000000a1', null, 'stikeri', 'Sticker', 1, false),
      ('00000000-0000-0000-0000-0000000000a1', null, '002', 'Camera', 1, false),
      ('00000000-0000-0000-0000-0000000000a1', null, 'gift-only', 'Gift', 1, false),
      ('00000000-0000-0000-0000-0000000000a4', null, 'gift-only', 'Gift', 2, true);
    INSERT INTO public.courier_shipments VALUES
      ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'TRKF1', '', null, null, null),
      ('00000000-0000-0000-0000-0000000000f2', null, 'TRKF2', '#1402', '002', 1,
        '[{"code":"002","qty":2},{"code":"stikeri","qty":"4"},{"code":"gift-only","qty":1},{"code":"exact_sku_match"}]'::jsonb),
      ('00000000-0000-0000-0000-0000000000f3', null, 'TRKF3', '#1403', 'stikeri', 3, null),
      ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000a4', 'TRKF4', '#1404', null, null, null);
  `);
  await db.exec(readFileSync('drizzle/migrations/0124_accountant_returned_item_details.sql', 'utf8'));
  await db.exec(readFileSync('drizzle/migrations/0125_accountant_returned_items_empty_count.sql', 'utf8'));
  await db.exec(readFileSync('drizzle/migrations/0126_accountant_returned_gift_items.sql', 'utf8'));
}, 30000);

afterAll(async () => {
  await db?.close();
});

const sales = async (includeReturned: boolean) => {
  const result = await db.query<{ report: { total_count: number; rows: Array<Record<string, unknown>> } }>(
    `SELECT public.accountant_sales(
      '2026-12-10'::date, '2026-12-12'::date, 'all', 'all', null,
      'sale_date', 'desc', 1, 50, $1
    ) AS report`,
    [includeReturned],
  );
  return result.rows[0].report;
};

const returnedItems = async (groupBy: string, periodKey: string) => {
  const result = await db.query<{ report: { total_count: number; rows: Array<Record<string, unknown>> } }>(
    `SELECT public.accountant_returned_items(
      '2026-12-10'::date, '2026-12-12'::date, $1, $2, 'all', 'all', null
    ) AS report`,
    [groupBy, periodKey],
  );
  return result.rows[0].report;
};

it('keeps Orders delivered-only by default and preserves separate gift rows', async () => {
  const report = await sales(false);
  expect(report.total_count).toBe(2);
  expect(report.rows.every((row) => row.is_returned === false)).toBe(true);
  expect(report.rows.find((row) => row.is_gift === true)).toMatchObject({ skus_summary: 'gift-only ×1', units: 1, onway_fee: null, net_payout: 0 });
  expect(report.rows.reduce((sum, row) => sum + Number(row.net_payout), 0)).toBe(31);
});

it('includes each final-declined shipment once with its total quantities and one negative fee', async () => {
  const report = await sales(true);
  expect(report.total_count).toBe(6);
  const returned = report.rows.filter((row) => row.is_returned === true);
  expect(returned).toHaveLength(4);
  const linked = returned.find((row) => row.shipment_id === '00000000-0000-0000-0000-0000000000f1');
  expect(linked).toMatchObject({
    order_number: '#1401',
    skus_summary: '002 ×1, gift-only ×1, stikeri ×4',
    units: 6,
    onway_fee: 6,
    net_payout: -6,
    is_gift: false,
  });
});

it('lists imported comment items and fallback quantities, including gifts but not internal markers', async () => {
  const report = await sales(true);
  const imported = report.rows.find((row) => row.shipment_id === '00000000-0000-0000-0000-0000000000f2');
  const fallback = report.rows.find((row) => row.shipment_id === '00000000-0000-0000-0000-0000000000f3');
  expect(imported).toMatchObject({ skus_summary: '002 ×2, gift-only ×1, stikeri ×4', units: 7, net_payout: -5 });
  expect(fallback).toMatchObject({ skus_summary: 'stikeri ×3', units: 3, net_payout: -4 });
});

it('keeps gift-only linked shipments visible and identifies them as gifts', async () => {
  const report = await sales(true);
  const giftOnly = report.rows.find((row) => row.shipment_id === '00000000-0000-0000-0000-0000000000f4');
  expect(giftOnly).toMatchObject({
    order_number: '#1404',
    skus_summary: 'gift-only ×2',
    units: 2,
    net_payout: -3,
    is_gift: true,
    is_returned: true,
  });
});

it('opens the exact daily and weekly Summary periods with the same item details', async () => {
  const day = await returnedItems('day', '2026-12-10');
  expect(day.total_count).toBe(1);
  expect(day.rows[0]).toMatchObject({
    tracking_number: 'TRKF1',
    skus_summary: '002 ×1, gift-only ×1, stikeri ×4',
    units: 6,
    failed_fee: 6,
  });
  const wrongDay = await returnedItems('day', '2026-12-09');
  expect(wrongDay.total_count).toBe(0);
  const week = await returnedItems('week', '2026-12-07');
  expect(week.total_count).toBe(4);
});

it('does not grant returned-item details to anonymous users', async () => {
  const result = await db.query<{ allowed: boolean }>(
    "SELECT has_function_privilege('anon', 'public.accountant_returned_items(date,date,text,text,text,text,text)', 'EXECUTE') AS allowed",
  );
  expect(result.rows[0].allowed).toBe(false);
});
