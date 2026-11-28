// Disposable PostgreSQL only: no customer records are created or changed.
import { execFileSync } from 'node:child_process';
import { chownSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
let directory = ''; let running = false;
const asUser = (program: string, args: string[]) => execFileSync(program, args, { uid: 1000, gid: 1000, stdio: 'pipe' });
function sql(query: string) {
 return execFileSync('/bin/psql', ['-h',directory,'-p','55448','-U','postgres','-d','postgres','-XAt','-v','ON_ERROR_STOP=1','-c',query], { env:{PATH:process.env.PATH}, encoding:'utf8', stdio:'pipe' }).trim();
}
beforeAll(() => {
 directory=mkdtempSync(join(tmpdir(),'landing-count-'));chownSync(directory,1000,1000);
 asUser('/bin/initdb',['-D',join(directory,'data'),'-U','postgres','--auth=trust','--no-locale']);
 asUser('/bin/pg_ctl',['-D',join(directory,'data'),'-l',join(directory,'log'),'-o',`-k ${directory} -p 55448 -c listen_addresses=''`,'-w','start']); running=true;
 sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE orders(id uuid PRIMARY KEY,status text,is_return boolean,onway_last_status text,tags text[]);
 CREATE TABLE order_items(order_id uuid,product_id text,sku text,quantity integer);
 CREATE TABLE courier_shipments(original_order_id uuid,is_return boolean,derived_state text);
 CREATE FUNCTION is_test_sku(text) RETURNS boolean LANGUAGE sql AS $$SELECT $1='test1'$$;`);
 const isolation=readFileSync('drizzle/migrations/0060_test_order_isolation.sql','utf8');
 sql(isolation.slice(isolation.indexOf('CREATE OR REPLACE FUNCTION public.is_test_order'),isolation.indexOf('-- Hard guard:')));
 const delivery=readFileSync('drizzle/migrations/0049_replacement_from_lead.sql','utf8');
 sql(delivery.slice(0,delivery.indexOf('-- One atomic step:')));
 sql(readFileSync('drizzle/migrations/0112_product_delivered_order_count.sql','utf8'));
 sql(readFileSync('drizzle/migrations/0113_product_delivered_order_count_fast_candidates.sql','utf8'));
 for(let n=1;n<=8;n++) {
 const id=`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
 const status=n===3?'new':n===6?'cancelled':n===7?'merged':'delivered';
 sql(`INSERT INTO orders VALUES('${id}','${status}',${n===4},${n===2?"'ჩაბარდა'":"NULL"},${n===5?"ARRAY['test_sku']":"'{}'"}); INSERT INTO order_items VALUES('${id}','product','0019',3);`);
 }
 sql(`UPDATE orders SET status='shipped' WHERE id IN ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
 INSERT INTO courier_shipments VALUES('00000000-0000-0000-0000-000000000001',false,'DELIVERED');
 INSERT INTO order_items VALUES('00000000-0000-0000-0000-000000000008','other','test1',1);
 INSERT INTO order_items VALUES('00000000-0000-0000-0000-000000000001','product','0019',1);`);
},30000);
afterAll(()=>{if(running)asUser('/bin/pg_ctl',['-D',join(directory,'data'),'-m','immediate','-w','stop']);if(directory)rmSync(directory,{recursive:true,force:true});});
describe('public delivered-order aggregate',()=>{
 it('counts distinct successful deliveries, not units, leads, tests, returns or cancelled/merged orders',()=>{
 expect(sql(`SET ROLE anon; SELECT public.product_delivered_order_count('product','0019')`).split('\n').pop()).toBe('2');
 });
 it('returns zero for a product with no real delivered orders',()=>{
 expect(sql(`SET ROLE anon; SELECT public.product_delivered_order_count('missing','missing')`).split('\n').pop()).toBe('0');
 });
 it('does not grant anonymous access to customer orders',()=>{
 expect(()=>sql('SET ROLE anon; SELECT * FROM public.orders')).toThrow();
 });
});
