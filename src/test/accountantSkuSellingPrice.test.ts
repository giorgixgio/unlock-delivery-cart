import { execFileSync } from "node:child_process";
import { chownSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let directory = "";
let running = false;
const PORT = "55446";
const run = (program: string, args: string[]) =>
  execFileSync(program, args, { uid: 1000, gid: 1000, stdio: "pipe" });
const sql = (query: string) =>
  execFileSync(
    "/bin/psql",
    ["-h", directory, "-p", PORT, "-U", "postgres", "-d", "postgres", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", query],
    { encoding: "utf8", stdio: "pipe" },
  ).trim();
type SkuRow = {
  sku: string;
  title: string;
  units_sold: number;
  orders_count: number;
  gross_amount: number;
  avg_selling_price: number;
  net_payout_attributed: number;
  is_gift: boolean;
};

const report = () =>
  JSON.parse(sql("SELECT public.accountant_by_sku('2026-11-01','2026-11-30');")) as {
    rows: SkuRow[];
    total_gross: number;
  };
const rowFor = (rows: SkuRow[], sku: string, gift: boolean) =>
  rows.find((r) => r.sku === sku && Boolean(r.is_gift) === gift);

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "sku-selling-price-test-"));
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
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '00000000-0000-0000-0000-000000000099'::uuid $$;
    CREATE FUNCTION public.is_accountant_or_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.is_active_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.is_test_order(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.is_test_sku(text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.onway_expected_payout_date(d date) RETURNS date LANGUAGE sql AS $$ SELECT d $$;
    CREATE TABLE public.orders(id uuid PRIMARY KEY, public_order_number text, subtotal numeric, shipping_fee numeric);
    CREATE TABLE public.products(id uuid PRIMARY KEY, sku text, title text, price numeric, warehouse text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.order_items(id serial PRIMARY KEY, order_id uuid, product_id uuid, sku text, title text, quantity int, unit_price numeric, is_gift boolean);
    CREATE TABLE public.courier_shipments(
      id uuid PRIMARY KEY, original_order_id uuid, derived_state text, is_return boolean,
      final_status_date timestamptz, latest_status_date timestamptz, tracking_number text,
      order_number text, sender_name text, source text, cod_amount numeric,
      onway_shipping_price numeric, onway_extra_services_price numeric, company_receives numeric,
      comment_items jsonb, sku text, quantity int);
    CREATE FUNCTION public._accountant_failed_shipments(date,date,text,text,text)
    RETURNS TABLE(shipment_id uuid, event_date date, payout_date date, store text, source text, failed_fee numeric)
    LANGUAGE sql AS $$ SELECT * FROM (VALUES
      ('00000000-0000-0000-0000-0000000000f1'::uuid, '2026-11-10'::date, '2026-11-10'::date, '[REDACTED]', 'excel', 5.00::numeric)
    ) AS f(shipment_id, event_date, payout_date, store, source, failed_fee) $$;

    INSERT INTO public.products(id, sku, title, price, warehouse) VALUES
      ('00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 29, 'B'),
      ('00000000-0000-0000-0000-0000000000a2', '0019', 'Car Nozzle', 19, 'B'),
      ('00000000-0000-0000-0000-0000000000a3', 'stikeri', 'Phone Sticker', 24, 'B'),
      ('00000000-0000-0000-0000-0000000000a4', 'G888-T4656-0012_4', 'Wood Disc', 24, 'B');

    -- #1001 camera 29 + free sticker, customer paid 35 (29 + 6 delivery)
    -- #1002 camera 30 + nozzle 10 + free sticker x2, customer paid 46 (40 + 6 delivery)
    -- #1003 discounted 3-disc pack: the item line still says 24 x 3 = 72, the customer paid 29 + 6 delivery
    INSERT INTO public.orders VALUES
      ('00000000-0000-0000-0000-0000000000b1', '#1001', 29, 6),
      ('00000000-0000-0000-0000-0000000000b2', '#1002', 40, 6),
      ('00000000-0000-0000-0000-0000000000b3', '#1003', 29, 6);

    INSERT INTO public.order_items(order_id, product_id, sku, title, quantity, unit_price, is_gift) VALUES
      ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 1, 29, false),
      ('00000000-0000-0000-0000-0000000000b1', NULL, 'stikeri', 'Sticker', 1, 0, false),
      ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', '002', 'Mini Camera', 1, 30, false),
      ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2', '0019', 'Car Nozzle', 1, 10, false),
      ('00000000-0000-0000-0000-0000000000b2', NULL, 'stikeri', 'Sticker', 2, 0, false),
      ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a4', 'G888-T4656-0012_4', 'Wood Disc', 3, 24, false);

    INSERT INTO public.courier_shipments VALUES
      ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 'DELIVERED', false, '2026-11-10 12:00:00+04', '2026-11-10 12:00:00+04', 'TRK1', '#1001', '[REDACTED]', 'excel', 35, 5, 0, 30, '[{"code":"002","qty":1},{"code":"stikeri","qty":1}]'::jsonb, null, null),
      ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 'DELIVERED', false, '2026-11-12 12:00:00+04', '2026-11-12 12:00:00+04', 'TRK2', '#1002', '[REDACTED]', 'excel', 46, 6, 0, 40, '[{"code":"002","qty":1},{"code":"0019","qty":1},{"code":"stikeri","qty":2}]'::jsonb, null, null),
      ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000b3', 'DELIVERED', false, '2026-11-14 12:00:00+04', '2026-11-14 12:00:00+04', 'TRK3', '#1003', '[REDACTED]', 'api', 35, 5, 0, 29.3, '[{"code":"0012_4","qty":3}]'::jsonb, null, null),
      ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 'FAILED_FINAL', false, '2026-11-10 12:00:00+04', '2026-11-10 12:00:00+04', 'TRKF1', '#1099', '[REDACTED]', 'excel', 35, 5, 0, 0, null, '002', 1);
  `);
  sql(readFileSync("drizzle/migrations/0120_accountant_gift_items_support.sql", "utf8"));
  sql(readFileSync("drizzle/migrations/0121_accountant_sku_selling_price.sql", "utf8"));
}, 60000);

afterAll(() => {
  if (running) run("/bin/pg_ctl", ["-D", join(directory, "data"), "-m", "immediate", "-w", "stop"]);
  if (directory) rmSync(directory, { recursive: true, force: true });
});

describe("By SKU selling price", () => {
  it("prices a discounted pack by what the customer paid, per unit, without the delivery fee", () => {
    const rows = report().rows;
    const discs = rowFor(rows, "G888-T4656-0012_4", false)!;
    // the stored item line says 24 x 3 = 72, the customer paid 29 + 6 delivery
    expect(discs.units_sold).toBe(3);
    expect(discs.gross_amount).toBe(29);
    expect(discs.avg_selling_price).toBe(9.67);
  });

  it("splits product money across paid lines by price and keeps the gift line at its configured value", () => {
    const rows = report().rows;
    const camera = rowFor(rows, "002", false)!;
    const nozzle = rowFor(rows, "0019", false)!;
    const sticker = rowFor(rows, "stikeri", true)!;
    // #1001 paid 29 for the camera, #1002 paid 30 of the 40 product money, nozzle 10
    expect(camera.units_sold).toBe(2);
    expect(camera.gross_amount).toBe(59);
    expect(camera.avg_selling_price).toBe(29.5);
    expect(nozzle.gross_amount).toBe(10);
    expect(nozzle.avg_selling_price).toBe(10);
    // the free sticker is a gift line at its configured value (0 GEL), never a share of the price
    expect(sticker.units_sold).toBe(3);
    expect(sticker.gross_amount).toBe(0);
    expect(sticker.avg_selling_price).toBe(0);
  });

  it("totals the product money customers paid, delivery fees excluded", () => {
    expect(report().total_gross).toBe(98);
  });

  it("keeps the selling price independent of Onway's charges and failed-delivery fees", () => {
    const rows = report().rows;
    const camera = rowFor(rows, "002", false)!;
    // a failed delivery fee is still deducted from money received, never from the selling price
    expect(camera.net_payout_attributed).toBeLessThan(camera.gross_amount);
    expect(camera.avg_selling_price).toBe(29.5);
  });
});
