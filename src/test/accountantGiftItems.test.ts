import { execFileSync } from "node:child_process";
import { chownSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let directory = "";
let running = false;
const PORT = "55442";
const run = (program: string, args: string[]) =>
  execFileSync(program, args, { uid: 1000, gid: 1000, stdio: "pipe" });
const sql = (query: string) =>
  execFileSync(
    "/bin/psql",
    ["-h", directory, "-p", PORT, "-U", "postgres", "-d", "postgres", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", query],
    { encoding: "utf8", stdio: "pipe" },
  ).trim();

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "gift-items-test-"));
  chownSync(directory, 1000, 1000);
  run("/bin/initdb", ["-D", join(directory, "data"), "-U", "postgres", "--auth=trust", "--no-locale"]);
  run("/bin/pg_ctl", [
    "-D",
    join(directory, "data"),
    "-l",
    join(directory, "postgres.log"),
    "-o",
    `-k ${directory} -p ${PORT} -c listen_addresses=''`,
    "-w",
    "start",
  ]);
  running = true;

  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE public._test_ctx(role_mode text);
    INSERT INTO public._test_ctx VALUES ('admin');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '00000000-0000-0000-0000-000000000099'::uuid $$;
    CREATE FUNCTION public.is_accountant_or_admin(uuid) RETURNS boolean LANGUAGE sql AS $$
      SELECT (SELECT role_mode FROM public._test_ctx LIMIT 1) IN ('admin', 'accountant')
    $$;
    CREATE FUNCTION public.is_active_admin(uuid) RETURNS boolean LANGUAGE sql AS $$
      SELECT (SELECT role_mode FROM public._test_ctx LIMIT 1) = 'admin'
    $$;
    CREATE FUNCTION public.is_test_order(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.is_test_sku(text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.onway_expected_payout_date(d date) RETURNS date LANGUAGE sql AS $$ SELECT d $$;
    CREATE TABLE public.orders(id uuid PRIMARY KEY, public_order_number text);
    CREATE TABLE public.products(id uuid PRIMARY KEY, sku text, title text, price numeric, warehouse text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.order_items(id serial PRIMARY KEY, order_id uuid, product_id uuid, sku text, title text, quantity int, unit_price numeric, is_gift boolean);
    CREATE TABLE public.courier_shipments(
      id uuid PRIMARY KEY,
      original_order_id uuid,
      derived_state text,
      is_return boolean,
      final_status_date timestamptz,
      latest_status_date timestamptz,
      tracking_number text,
      order_number text,
      sender_name text,
      source text,
      cod_amount numeric,
      onway_shipping_price numeric,
      onway_extra_services_price numeric,
      company_receives numeric,
      comment_items jsonb,
      sku text,
      quantity int
    );
    CREATE FUNCTION public._accountant_failed_shipments(date,date,text,text,text)
    RETURNS TABLE(shipment_id uuid, event_date date, payout_date date, store text, source text, failed_fee numeric)
    LANGUAGE sql AS $$ SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-0000000000f1'::uuid, '2026-11-10'::date, '2026-11-10'::date, 'TrendMart', 'api', 5.00::numeric)
    ) AS f(shipment_id, event_date, payout_date, store, source, failed_fee) $$;

    INSERT INTO public.products(id, sku, title, price, warehouse) VALUES
      ('00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 29, 'B'),
      ('00000000-0000-0000-0000-0000000000a2', '0019', 'Car Nozzle', 19, 'B'),
      ('00000000-0000-0000-0000-0000000000a3', 'stikeri', 'Phone Sticker', 24, 'B');

    INSERT INTO public.orders VALUES
      ('00000000-0000-0000-0000-0000000000b1', '#1001'),
      ('00000000-0000-0000-0000-0000000000b2', '#1002');

    -- Order 1: 002 (29 GEL) + free stikeri (unit_price 0, is_gift false — matches real live data)
    INSERT INTO public.order_items(order_id, product_id, sku, title, quantity, unit_price, is_gift) VALUES
      ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 1, 29, false),
      ('00000000-0000-0000-0000-0000000000b1', NULL, 'stikeri', 'Sticker', 1, 0, false);

    -- Order 2: 002 (30 GEL) + 0019 (10 GEL) + free stikeri (qty 2) — tests proportional deduction across 2 paid items
    INSERT INTO public.order_items(order_id, product_id, sku, title, quantity, unit_price, is_gift) VALUES
      ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 1, 30, false),
      ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', '0019', 'Car Nozzle', 1, 10, false),
      ('00000000-0000-0000-0000-0000000000b2', NULL, 'stikeri', 'Sticker', 2, 0, false);

    INSERT INTO public.courier_shipments VALUES
      ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 'DELIVERED', false, '2026-11-10 12:00:00+04', '2026-11-10 12:00:00+04', 'TRK1', '#1001', 'TrendMart', 'excel', 34, 5, 0, 29, '[{"code":"002","qty":1},{"code":"stikeri","qty":1}]'::jsonb, null, null),
      ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 'DELIVERED', false, '2026-11-12 12:00:00+04', '2026-11-12 12:00:00+04', 'TRK2', '#1002', 'TrendMart', 'excel', 45, 5, 0, 40, '[{"code":"002","qty":1},{"code":"0019","qty":1},{"code":"stikeri","qty":2}]'::jsonb, null, null),
      ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'FAILED_FINAL', false, '2026-11-10 12:00:00+04', '2026-11-10 12:00:00+04', 'TRKF1', '#1099', 'TrendMart', 'excel', 34, 5, 0, 0, null, '002', 1);
  `);
  sql(readFileSync("drizzle/migrations/0120_accountant_gift_items_support.sql", "utf8"));
}, 30000);

afterAll(() => {
  if (running) run("/bin/pg_ctl", ["-D", join(directory, "data"), "-m", "immediate", "-w", "stop"]);
  if (directory) rmSync(directory, { recursive: true, force: true });
});

describe("accountant_gift_items settings, permissions and reporting", () => {
  it("seeds stikeri at 0 GEL and locks direct table access behind RPCs", () => {
    expect(sql("SELECT has_table_privilege('anon','public.accountant_gift_items','SELECT');")).toBe("f");
    expect(sql("SELECT has_table_privilege('authenticated','public.accountant_gift_items','SELECT');")).toBe("f");
    expect(sql("SELECT has_function_privilege('anon','public.accountant_list_gift_items()','EXECUTE');")).toBe("f");
    expect(sql("SELECT has_function_privilege('authenticated','public.accountant_list_gift_items()','EXECUTE');")).toBe("t");

    const list = JSON.parse(sql("SELECT public.accountant_list_gift_items();"));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      code: "stikeri",
      display_title: "მობილურის სტიკერი (საჩუქარი)",
      unit_value: 0,
      is_active: true,
    });
  });

  it("with unit_value = 0, keeps full order money on paid items and separates gift units", () => {
    const summary = JSON.parse(sql("SELECT public.accountant_summary('2026-11-01','2026-11-25');"));
    expect(summary.kpis.delivered_orders).toBe(2);
    expect(summary.kpis.units_sold).toBe(3); // 002(1) + 002(1) + 0019(1), NOT stikeri(3)
    expect(summary.kpis.gift_units).toBe(3); // 1 + 2
    expect(summary.kpis.net_payout).toBe(64); // 29 + 40 - 5 failed

    const lines = JSON.parse(sql("SELECT public.accountant_export_line_items('2026-11-01','2026-11-25');"));
    const stikeriLines = lines.filter((l: { sku: string }) => l.sku === "stikeri");
    expect(stikeriLines).toHaveLength(2);
    expect(stikeriLines.every((l: { is_gift: boolean; attributed_amount: number }) => l.is_gift && l.attributed_amount === 0)).toBe(true);
    const totalLineAmount = lines.reduce((s: number, l: { attributed_amount: number }) => s + l.attributed_amount, 0);
    expect(Number(totalLineAmount.toFixed(2))).toBe(69); // 29 + 40 exact

    const sales = JSON.parse(sql("SELECT public.accountant_sales('2026-11-01','2026-11-25');"));
    expect(sales.total_count).toBe(4); // 2 paid rows + 2 gift rows
    const salesTotal = sales.rows.reduce((s: number, r: { net_payout: number }) => s + r.net_payout, 0);
    expect(Number(salesTotal.toFixed(2))).toBe(69);
    expect(sales.rows.filter((r: { is_gift: boolean }) => r.is_gift).every((r: { onway_fee: number | null }) => r.onway_fee === null)).toBe(true);

    const bySku = JSON.parse(sql("SELECT public.accountant_by_sku('2026-11-01','2026-11-25');"));
    const stickerSku = bySku.rows.find((r: { sku: string }) => r.sku === "stikeri");
    expect(stickerSku).toMatchObject({ is_gift: true, units_sold: 3, orders_count: 2, net_payout_attributed: 0 });
    expect(bySku.total_units).toBe(3);
    expect(bySku.total_gift_units).toBe(3);
    expect(bySku.total_net_payout).toBe(64);
  });

  it("allows accountant to edit only unit_value and recalculates past reports proportionally with exact totals", () => {
    sql("UPDATE public._test_ctx SET role_mode = 'accountant';");
    // Accountant cannot edit title or is_active
    expect(() => sql("SELECT public.accountant_update_gift_item('stikeri', 4, 'Hacked', NULL);")).toThrow();
    expect(() => sql("SELECT public.accountant_update_gift_item('stikeri', 4, NULL, false);")).toThrow();

    // Accountant CAN edit unit_value to 4 GEL
    const updated = JSON.parse(sql("SELECT public.accountant_update_gift_item('stikeri', 4);"));
    expect(updated.unit_value).toBe(4);

    // Past reports recalculate automatically:
    // Order 1 (29 GEL): stikeri = 4, 002 = 25
    // Order 2 (40 GEL): stikeri (qty 2) = 8, remaining 32 split 30:10 -> 002 = 24, 0019 = 8
    const lines = JSON.parse(sql("SELECT public.accountant_export_line_items('2026-11-01','2026-11-25');"));
    const trk1 = lines.filter((l: { tracking_number: string }) => l.tracking_number === "TRK1");
    expect(trk1.find((l: { sku: string }) => l.sku === "stikeri").attributed_amount).toBe(4);
    expect(trk1.find((l: { sku: string }) => l.sku === "002").attributed_amount).toBe(25);

    const trk2 = lines.filter((l: { tracking_number: string }) => l.tracking_number === "TRK2");
    expect(trk2.find((l: { sku: string }) => l.sku === "stikeri").attributed_amount).toBe(8);
    expect(trk2.find((l: { sku: string }) => l.sku === "002").attributed_amount).toBe(24);
    expect(trk2.find((l: { sku: string }) => l.sku === "0019").attributed_amount).toBe(8);

    // Totals remain 100% identical!
    const summary = JSON.parse(sql("SELECT public.accountant_summary('2026-11-01','2026-11-25');"));
    expect(summary.kpis.net_payout).toBe(64);
    expect(summary.kpis.units_sold).toBe(3);
    expect(summary.kpis.gift_units).toBe(3);

    const bySku = JSON.parse(sql("SELECT public.accountant_by_sku('2026-11-01','2026-11-25');"));
    expect(bySku.total_net_payout).toBe(64);
    expect(bySku.rows.find((r: { sku: string }) => r.sku === "stikeri").net_payout_attributed).toBe(12); // 4 + 8
    const skuSum = bySku.rows.reduce((s: number, r: { net_payout_attributed: number }) => s + r.net_payout_attributed, 0);
    expect(Number(skuSum.toFixed(2))).toBe(64);

    // Non-staff user is blocked
    sql("UPDATE public._test_ctx SET role_mode = 'other';");
    expect(() => sql("SELECT public.accountant_list_gift_items();")).toThrow();
    expect(() => sql("SELECT public.accountant_update_gift_item('stikeri', 0);")).toThrow();
  });
});