// Disposable PostgreSQL only: no customer data or production credentials.
import { execFileSync } from 'node:child_process';
import { chownSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';

let directory = '';
let running = false;
const run = (program: string, args: string[]) => execFileSync(program, args, { uid: 1000, gid: 1000, stdio: 'pipe' });
const sql = (query: string) => execFileSync('/bin/psql', ['-h', directory, '-p', '55459', '-U', 'postgres', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8', stdio: 'pipe' }).trim();
const asRole = (role: string, email: string, query: string) => sql(`SET ROLE ${role}; SET request.jwt.claims='{"email":"${email}"}'; ${query}`).split('\n').at(-1);

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'selected-security-'));
  chownSync(directory, 1000, 1000);
  run('/bin/initdb', ['-D', join(directory, 'data'), '-U', 'postgres', '--auth=trust', '--no-locale']);
  run('/bin/pg_ctl', ['-D', join(directory, 'data'), '-l', join(directory, 'log'), '-o', `-k ${directory} -p 55459 -c listen_addresses=''`, '-w', 'start']);
  running = true;
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT NULL::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated;
    CREATE TABLE admin_users(email text,role text,is_active boolean);
    INSERT INTO admin_users VALUES('admin@example.test','admin',true),('operator@example.test','operator',true),('inactive@example.test','admin',false);
    GRANT SELECT ON admin_users TO authenticated;
    CREATE FUNCTION is_active_admin(uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$SELECT EXISTS(SELECT 1 FROM admin_users WHERE email=auth.jwt()->>'email' AND is_active AND role IN ('admin','operator'))$$;
    REVOKE EXECUTE ON FUNCTION is_active_admin(uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION is_active_admin(uuid) TO authenticated;
    CREATE TABLE site_settings(key text PRIMARY KEY,value text);
    GRANT SELECT ON site_settings TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON site_settings TO authenticated; GRANT ALL ON site_settings TO service_role;
    ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Anyone can read site_settings" ON site_settings FOR SELECT USING(true);
    CREATE POLICY "Admins can manage site_settings" ON site_settings FOR ALL USING(is_active_admin(auth.uid())) WITH CHECK(is_active_admin(auth.uid()));
    INSERT INTO site_settings VALUES('logo_url_bigmart','public-logo-a'),('logo_url_trendmart','public-logo-b'),('minimum_product_quantity','3'),('landing_upsells_enabled','false'),('telegram_alert_secret','test-only-not-a-real-secret'),('telegram_chat_id','private'),('onway_pickup_phones','private'),('sms_sequence','private'),('customs_receiver_name','private');
    CREATE TABLE product_stats(product_id text PRIMARY KEY,view_count int);
    GRANT SELECT ON product_stats TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON product_stats TO authenticated; GRANT ALL ON product_stats TO service_role;
    ALTER TABLE product_stats ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Anyone can read product_stats" ON product_stats FOR SELECT USING(true);
    CREATE POLICY "Admins can manage product_stats" ON product_stats FOR ALL USING(is_active_admin(auth.uid()));
    INSERT INTO product_stats VALUES('product',42);
    CREATE TABLE call_queue_settings(id boolean PRIMARY KEY,max_attempts int);
    GRANT SELECT ON call_queue_settings TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON call_queue_settings TO authenticated; GRANT ALL ON call_queue_settings TO service_role;
    ALTER TABLE call_queue_settings ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "cq settings staff read" ON call_queue_settings FOR SELECT TO authenticated USING(is_active_admin(auth.uid()));
    CREATE POLICY "cq settings admin insert" ON call_queue_settings FOR INSERT TO authenticated WITH CHECK(EXISTS(SELECT 1 FROM admin_users WHERE email=auth.jwt()->>'email' AND role='admin' AND is_active));
    CREATE POLICY "cq settings admin update" ON call_queue_settings FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM admin_users WHERE email=auth.jwt()->>'email' AND role='admin' AND is_active)) WITH CHECK(true);
    INSERT INTO call_queue_settings VALUES(true,3);
    CREATE FUNCTION test_revoke_actor() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF current_setting('test.revoke_actor',true)='1' THEN PERFORM set_config('request.jwt.claims','{"email":"operator@example.test"}',true); END IF; RETURN NEW; END$$;
    CREATE TRIGGER test_revoke_actor BEFORE UPDATE ON call_queue_settings FOR EACH ROW EXECUTE FUNCTION test_revoke_actor();`);
  sql(readFileSync('drizzle/migrations/0118_restrict_selected_internal_settings_access.sql', 'utf8'));
  sql(readFileSync('drizzle/migrations/0119_scope_selected_settings_admin_policies.sql', 'utf8'));
}, 30000);

afterAll(() => {
  if (running) run('/bin/pg_ctl', ['-D', join(directory, 'data'), '-m', 'immediate', '-w', 'stop']);
  if (directory) rmSync(directory, { recursive: true, force: true });
});

it('anonymous storefront sees exactly the four public settings without admin helper access', () => {
  expect(asRole('anon', '', `SELECT string_agg(key,',' ORDER BY key) FROM site_settings;`)).toBe('landing_upsells_enabled,logo_url_bigmart,logo_url_trendmart,minimum_product_quantity');
});
it('normal signed-in customers cannot read internal settings or the alert credential', () => {
  expect(asRole('authenticated', 'customer@example.test', `SELECT count(*) FROM site_settings WHERE key IN ('telegram_alert_secret','telegram_chat_id','onway_pickup_phones','sms_sequence','customs_receiver_name');`)).toBe('0');
});
it('active authorized staff retain all settings access and inactive accounts do not', () => {
  expect(asRole('authenticated', 'admin@example.test', `SELECT count(*) FROM site_settings;`)).toBe('9');
  expect(asRole('authenticated', 'inactive@example.test', `SELECT count(*) FROM site_settings;`)).toBe('4');
});
it('customers cannot alter public or private settings', () => {
  expect(asRole('authenticated', 'customer@example.test', `UPDATE site_settings SET value='forbidden' WHERE key='minimum_product_quantity';`)).toBe('UPDATE 0');
  expect(() => asRole('anon', '', `UPDATE site_settings SET value='forbidden' WHERE key='minimum_product_quantity';`)).toThrow();
  expect(sql(`SELECT value FROM site_settings WHERE key='minimum_product_quantity';`)).toBe('3');
});
it('internal product statistics are hidden from anonymous and nonstaff callers', () => {
  expect(asRole('anon', '', 'SELECT count(*) FROM product_stats;')).toBe('0');
  expect(asRole('authenticated', 'customer@example.test', 'SELECT count(*) FROM product_stats;')).toBe('0');
  expect(asRole('authenticated', 'admin@example.test', 'SELECT view_count FROM product_stats;')).toBe('42');
});
it('operators and inactive admins cannot edit queue settings', () => {
  expect(asRole('authenticated', 'operator@example.test', 'UPDATE call_queue_settings SET max_attempts=99;')).toBe('UPDATE 0');
  expect(asRole('authenticated', 'inactive@example.test', 'UPDATE call_queue_settings SET max_attempts=99;')).toBe('UPDATE 0');
  expect(() => asRole('authenticated', 'operator@example.test', 'INSERT INTO call_queue_settings VALUES(false,99);')).toThrow();
});
it('active admins can edit queue settings', () => {
  expect(asRole('authenticated', 'admin@example.test', 'UPDATE call_queue_settings SET max_attempts=4 WHERE id=true;')).toBe('UPDATE 1');
  expect(sql('SELECT max_attempts FROM call_queue_settings;')).toBe('4');
});
it('queue write-time check rejects an actor who loses administrator authorization during the update', () => {
  expect(() => asRole('authenticated', 'admin@example.test', "SET test.revoke_actor='1'; UPDATE call_queue_settings SET max_attempts=99 WHERE id=true;")).toThrow();
  expect(sql('SELECT max_attempts FROM call_queue_settings;')).toBe('4');
});
it('service jobs retain internal settings access', () => {
  expect(asRole('service_role', '', "SELECT count(*) FROM site_settings WHERE key='telegram_alert_secret';")).toBe('1');
});