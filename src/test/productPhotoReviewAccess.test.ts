// Runs only against disposable PostgreSQL; never writes customer data.
import { execFileSync } from 'node:child_process';
import { chownSync,mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll,afterAll,it,expect } from 'vitest';
let directory='';let running=false;
const asUser=(program:string,args:string[])=>execFileSync(program,args,{uid:1000,gid:1000,stdio:'pipe'});
const sql=(query:string)=>execFileSync('/bin/psql',['-h',directory,'-p','55449','-U','postgres','-XAt','-v','ON_ERROR_STOP=1','-c',query],{encoding:'utf8',stdio:'pipe'}).trim();
const asRole=(role:string,email:string,query:string)=>sql(`SET ROLE ${role}; SET request.jwt.claims='{"email":"${email}"}'; ${query}`);
beforeAll(()=>{
 directory=mkdtempSync(join(tmpdir(),'product-reviews-'));chownSync(directory,1000,1000);
 asUser('/bin/initdb',['-D',join(directory,'data'),'-U','postgres','--auth=trust','--no-locale']);
 asUser('/bin/pg_ctl',['-D',join(directory,'data'),'-l',join(directory,'log'),'-o',`-k ${directory} -p 55449 -c listen_addresses=''`,'-w','start']);running=true;
 sql(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE SCHEMA auth;CREATE SCHEMA storage;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT NULL::uuid$$;
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 GRANT USAGE ON SCHEMA auth,storage TO anon,authenticated;
 CREATE TABLE admin_users(email text,role text,is_active boolean);INSERT INTO admin_users VALUES('admin@example.test','admin',true),('operator@example.test','operator',true);
 CREATE FUNCTION is_active_admin(uuid) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$SELECT EXISTS(SELECT 1 FROM admin_users WHERE email=auth.jwt()->>'email' AND is_active)$$;
 CREATE TABLE products(id text PRIMARY KEY);INSERT INTO products VALUES('product'),('other');
 CREATE TABLE product_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),product_id text,product_sku text NOT NULL,customer_display_name text NOT NULL,city text NOT NULL DEFAULT '',rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),text text NOT NULL DEFAULT '',photo_urls jsonb NOT NULL DEFAULT '[]',source text NOT NULL CHECK(source IN ('order_link','facebook_comment','manual_import','demo')),status text NOT NULL DEFAULT 'pending',created_at timestamptz DEFAULT now(),order_id uuid);
 ALTER TABLE product_reviews ENABLE ROW LEVEL SECURITY;
 CREATE POLICY reviews_admin ON product_reviews FOR ALL TO authenticated USING(is_active_admin(auth.uid())) WITH CHECK(is_active_admin(auth.uid()));
 CREATE POLICY reviews_public ON product_reviews FOR SELECT TO anon,authenticated USING(status='approved');
 CREATE TABLE storage.objects(name text,bucket_id text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT SELECT ON storage.objects TO anon,authenticated;GRANT INSERT,UPDATE,DELETE ON storage.objects TO authenticated;`);
 sql(readFileSync('drizzle/migrations/0114_manual_product_photo_reviews.sql','utf8'));
 sql(`REVOKE EXECUTE ON FUNCTION is_active_admin(uuid) FROM PUBLIC;GRANT EXECUTE ON FUNCTION is_active_admin(uuid) TO authenticated;
 CREATE FUNCTION public.review_photo_upload_allowed(text) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
 CREATE POLICY review_photos_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id='review-photos' AND is_active_admin(auth.uid()));
 CREATE POLICY review_photos_insert ON storage.objects FOR INSERT TO anon,authenticated WITH CHECK(bucket_id='review-photos' AND review_photo_upload_allowed(name));`);
 sql(readFileSync('drizzle/migrations/0115_review_photo_public_access_scope.sql','utf8'));
 sql(`INSERT INTO product_reviews(id,product_id,product_sku,customer_display_name,rating,text,source,status,review_channel,is_visible,photo_urls,sort_order) VALUES
 ('00000000-0000-0000-0000-000000000001','product','0019','Text',5,'real','manual_import','pending','facebook',true,'[]',0),
 ('00000000-0000-0000-0000-000000000002','product','0019','Photo',4,'real','manual_import','pending','sms',true,'["product/photo.webp"]',1),
 ('00000000-0000-0000-0000-000000000003','product','0019','Hidden',1,'hidden','manual_import','pending','phone_call',false,'["product/hidden.webp"]',2),
 ('00000000-0000-0000-0000-000000000004','other','0020','Other',3,'other','manual_import','pending','tiktok',true,'[]',0),
 ('00000000-0000-0000-0000-000000000005','product','0019','Legacy',5,'fixed','facebook_comment','approved',NULL,true,'[]',0);
 INSERT INTO storage.objects VALUES('product/photo.webp','product-review-photos'),('product/hidden.webp','product-review-photos');`);
},30000);
afterAll(()=>{if(running)asUser('/bin/pg_ctl',['-D',join(directory,'data'),'-m','immediate','-w','stop']);if(directory)rmSync(directory,{recursive:true,force:true});});
it('public feed contains only this product visible manual reviews, photo first',()=>{const result=asRole('anon','',`SELECT product_photo_review_feed('product');`);const rows=JSON.parse(result.slice(result.indexOf('[')));expect(rows.map((r:{customer_name:string})=>r.customer_name)).toEqual(['Photo','Text']);expect(rows[0]).not.toHaveProperty('order_id');expect(rows[0]).not.toHaveProperty('created_by');});
it('hidden rows and hidden photos cannot be read publicly',()=>{expect(asRole('anon','',`SELECT count(*) FROM product_reviews WHERE customer_display_name='Hidden';`).split('\n').at(-1)).toBe('0');expect(asRole('anon','',`SELECT name FROM storage.objects;`).split('\n').at(-1)).toBe('product/photo.webp');});
it('operators cannot edit manual reviews despite legacy broad staff policy',()=>{expect(asRole('authenticated','operator@example.test',`UPDATE product_reviews SET rating=1 WHERE customer_display_name='Text';`).split('\n').at(-1)).toBe('UPDATE 0');expect(()=>asRole('authenticated','operator@example.test',`INSERT INTO product_reviews(product_id,product_sku,customer_display_name,rating,source,review_channel) VALUES('product','0019','Forbidden',5,'manual_import','facebook');`)).toThrow();});
it('admin can edit and hide a manual review',()=>{expect(asRole('authenticated','admin@example.test',`UPDATE product_reviews SET rating=3 WHERE customer_display_name='Text';`).split('\n').at(-1)).toBe('UPDATE 1');expect(asRole('authenticated','admin@example.test',`UPDATE product_reviews SET is_visible=false WHERE customer_display_name='Text';`).split('\n').at(-1)).toBe('UPDATE 1');asRole('authenticated','admin@example.test',`UPDATE product_reviews SET is_visible=true,rating=5 WHERE customer_display_name='Text';`);});
it('database rejects more than five photos and invalid ratings',()=>{expect(()=>sql(`UPDATE product_reviews SET photo_urls='["product/a.webp","product/b.webp","product/c.webp","product/d.webp","product/e.webp","product/f.webp"]' WHERE customer_display_name='Photo';`)).toThrow();expect(()=>sql(`UPDATE product_reviews SET rating=6 WHERE customer_display_name='Text';`)).toThrow();});
it('rejects missing product and protects legacy discriminator',()=>{expect(()=>sql(`UPDATE product_reviews SET product_id=NULL WHERE customer_display_name='Text';`)).toThrow();expect(()=>sql(`UPDATE product_reviews SET review_channel=NULL WHERE customer_display_name='Text';`)).toThrow();});
it('reorder requires admin and the complete product-specific list',()=>{const ids=`ARRAY['00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001']::uuid[]`;expect(()=>asRole('authenticated','operator@example.test',`SELECT reorder_product_photo_reviews('product',${ids});`)).toThrow();asRole('authenticated','admin@example.test',`SELECT reorder_product_photo_reviews('product',${ids});`);expect(sql(`SELECT sort_order FROM product_reviews WHERE customer_display_name='Hidden';`)).toBe('1');expect(()=>asRole('authenticated','admin@example.test',`SELECT reorder_product_photo_reviews('product',ARRAY['00000000-0000-0000-0000-000000000004']::uuid[]);`)).toThrow();});
it('admin counts exclude legacy reviews and include hidden manual reviews',()=>expect(asRole('authenticated','admin@example.test',`SELECT review_count FROM product_photo_review_counts() WHERE product_id='product';`).split('\n').at(-1)).toBe('3'));