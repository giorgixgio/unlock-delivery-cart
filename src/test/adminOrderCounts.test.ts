import { execFileSync } from "node:child_process";
import { chownSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { displayedOrderCounts, REVIEW_CATEGORIES, type AdminOrderCounts } from "@/lib/adminOrderCounts";

let directory = "";
let running = false;
const run = (program: string, args: string[]) => execFileSync(program, args, { uid: 1000, gid: 1000, stdio: "pipe" });
const sql = (query: string) => execFileSync("/bin/psql", ["-h", directory, "-p", "55449", "-U", "postgres", "-d", "postgres", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8", stdio: "pipe" }).trim();
const counts = (store = "ALL"): AdminOrderCounts => JSON.parse(sql(`SELECT public.admin_order_counts('${store}');`));

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "orders-count-test-"));
  chownSync(directory, 1000, 1000);
  run("/bin/initdb", ["-D", join(directory, "data"), "-U", "postgres", "--auth=trust", "--no-locale"]);
  run("/bin/pg_ctl", ["-D", join(directory, "data"), "-l", join(directory, "postgres.log"), "-o", `-k ${directory} -p 55449 -c listen_addresses=''`, "-w", "start"]);
  running = true;
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.is_active_admin(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('test.admin',true),'1') <> '0' $$;
    CREATE TABLE public.products(id uuid PRIMARY KEY,sku text,warehouse text);
    CREATE TABLE public.order_items(order_id uuid,product_id uuid,sku text);
    CREATE TABLE public.orders(id uuid PRIMARY KEY, status text DEFAULT 'new',is_confirmed boolean DEFAULT false,
      is_fulfilled boolean DEFAULT false,review_required boolean DEFAULT false,tags text[] DEFAULT '{}',
      support_hold boolean DEFAULT false,call_outcome text,call_attempt_count int DEFAULT 0,
      next_call_after timestamptz,operator_viewed_at timestamptz);
    INSERT INTO public.orders(id) SELECT ('00000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid FROM generate_series(1,12)n;
    UPDATE public.orders SET operator_viewed_at=now() WHERE id='00000000-0000-0000-0000-000000000002';
    UPDATE public.orders SET call_attempt_count=2,call_outcome='no_answer' WHERE id='00000000-0000-0000-0000-000000000003';
    UPDATE public.orders SET call_outcome='callback',next_call_after=now()-interval '1 minute' WHERE id='00000000-0000-0000-0000-000000000004';
    UPDATE public.orders SET call_outcome='callback',next_call_after=now()+interval '1 day' WHERE id='00000000-0000-0000-0000-000000000005';
    UPDATE public.orders SET support_hold=true,call_outcome='callback' WHERE id='00000000-0000-0000-0000-000000000006';
    UPDATE public.orders SET status='confirmed',is_confirmed=true WHERE id='00000000-0000-0000-0000-000000000007';
    UPDATE public.orders SET status='shipped',is_fulfilled=true,review_required=true WHERE id='00000000-0000-0000-0000-000000000008';
    UPDATE public.orders SET status='return_review' WHERE id='00000000-0000-0000-0000-000000000009';
    UPDATE public.orders SET status='canceled' WHERE id='00000000-0000-0000-0000-000000000010';
    UPDATE public.orders SET tags='{test_sku}' WHERE id='00000000-0000-0000-0000-000000000011';
    UPDATE public.orders SET call_attempt_count=-1 WHERE id='00000000-0000-0000-0000-000000000012';
    INSERT INTO public.products VALUES('10000000-0000-0000-0000-000000000001','A-SKU','A'),('10000000-0000-0000-0000-000000000002','B-SKU','B');
    INSERT INTO public.order_items VALUES
      ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','B-SKU'),
      ('00000000-0000-0000-0000-000000000002',NULL,' a-sku '),
      ('00000000-0000-0000-0000-000000000003',NULL,'unknown'),
      ('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000001','A-SKU'),
      ('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000002','B-SKU');`);
  sql(readFileSync("drizzle/migrations/0117_admin_order_counts_and_review_breakdown.sql", "utf8"));
}, 30000);

afterAll(() => {
  if (running) run("/bin/pg_ctl", ["-D", join(directory, "data"), "-m", "immediate", "-w", "stop"]);
  if (directory) rmSync(directory, { recursive: true, force: true });
});

describe("Orders snapshot and review breakdown", () => {
  it("separates untouched leads from opened but never called leads", () => {
    expect(counts().breakdown.untouched).toBe(1);
    expect(counts().breakdown.opened).toBe(1);
  });
  it("separates retries, due callbacks and future callbacks", () => {
    expect(counts().breakdown.retry).toBe(1);
    expect(counts().breakdown.due).toBe(1);
    expect(counts().breakdown.scheduled).toBe(1);
  });
  it("counts issue-held callbacks only as issue holds, keeping parts equal to the total", () => {
    const result = counts();
    expect(result.breakdown.held).toBe(1);
    expect(result.breakdown.other).toBe(1);
    expect(result.review).toBe(7);
    expect(Object.values(result.breakdown).reduce((a, b) => a + b, 0)).toBe(result.review);
  });
  it("keeps shipped, confirmed, canceled and test orders out of the review set", () => {
    const result = counts();
    expect(result.ready).toBe(1);
    expect(result.fulfilled).toBe(1);
    expect(result.returns).toBe(1);
    expect(result.review).toBe(7);
  });
  it("matches product-ID priority, SKU fallback, mixed stores and missing-item B fallback", () => {
    expect(counts("A").review).toBe(3);
    expect(counts("B").review).toBe(5);
    expect(counts("A").breakdown.untouched).toBe(1);
    expect(counts("B").breakdown.untouched).toBe(0);
  });
  it("does not truncate totals at the API's 1000-row limit", () => {
    const line = sql(`BEGIN; INSERT INTO public.orders(id,status,is_confirmed,is_fulfilled)
      SELECT ('20000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'shipped',true,true FROM generate_series(1,1205)n;
      SELECT public.admin_order_counts('ALL'); ROLLBACK;`).split("\n").find(line => line.startsWith("{"));
    expect(JSON.parse(line ?? "{}").fulfilled).toBe(1206);
  });
  it("can narrow aggregate RPCs to the existing presentation order scope", () => {
    const result = JSON.parse(sql(`SELECT public.admin_order_counts('ALL',ARRAY['00000000-0000-0000-0000-000000000001']::uuid[]);`));
    expect(result.review).toBe(1);
    expect(result.ready).toBe(0);
  });
  it("allows only existing Orders administrators, never anonymous users", () => {
    expect(sql("SELECT has_function_privilege('anon','public.admin_order_counts(text,uuid[])','EXECUTE');")).toBe("f");
    expect(() => sql("SET test.admin='0'; SELECT public.admin_order_counts('ALL');")).toThrow();
  });
  it("rejects invalid store scope", () => {
    expect(() => counts("C")).toThrow();
  });
  it("keeps rounded display categories equal to the displayed total", () => {
    const result = displayedOrderCounts(counts(), n => Math.round(n * 0.6));
    expect(result.review).toBe(4);
    expect(REVIEW_CATEGORIES.reduce((sum, key) => sum + result.breakdown[key], 0)).toBe(4);
  });
});