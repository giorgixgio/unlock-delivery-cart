import { describe,it,expect,vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { reviewSchema,orderPhotoReviews,reviewSummary,resizedDimensions,REVIEW_SOURCES,fetchProductPhotoReviews,mixPhotoReviews,type PhotoReview } from '@/lib/productPhotoReviews';
const draft={customer_name:'ნინო კ.',city:'თბილისი',rating:5,review_text:'კარგი პროდუქტია',source:'facebook' as const,review_date:'2026-11-29',photo_urls:[]};
const row=(id:string,photos:string[],sort:number,rating=5):PhotoReview=>({...draft,id,photo_urls:photos,sort_order:sort,rating});
describe('manual product photo reviews',()=>{
 it('requires a customer name',()=>expect(reviewSchema.safeParse({...draft,customer_name:' '}).success).toBe(false));
 it('requires a rating from 1 to 5',()=>{for(const rating of [0,6,2.5])expect(reviewSchema.safeParse({...draft,rating}).success).toBe(false);for(const rating of [1,5])expect(reviewSchema.safeParse({...draft,rating}).success).toBe(true);});
 it('allows 0 to 5 photos, but not 6',()=>{expect(reviewSchema.safeParse(draft).success).toBe(true);expect(reviewSchema.safeParse({...draft,photo_urls:Array(5).fill('photo')}).success).toBe(true);expect(reviewSchema.safeParse({...draft,photo_urls:Array(6).fill('photo')}).success).toBe(false);});
 it('supports exactly the eight requested channels',()=>{expect(REVIEW_SOURCES).toEqual(['facebook','instagram','tiktok','whatsapp','phone_call','sms','website','other']);expect(reviewSchema.safeParse({...draft,source:'demo'}).success).toBe(false);});
 it('places photos first, preserving reorder within each group',()=>expect(orderPhotoReviews([row('text',[],0),row('photo2',['p'],2),row('photo1',['p'],1)]).map(r=>r.id)).toEqual(['photo1','photo2','text']));
 it('computes real average and count, and hides an empty strip',()=>{expect(reviewSummary([row('a',[],0,5),row('b',[],1,4),row('c',[],2,5)])).toEqual({count:3,average:14/3});expect(reviewSummary([])).toEqual({count:0,average:0});});
 it('resizes to at most 1200 pixels without upscaling',()=>{expect(resizedDimensions(2400,1600)).toEqual({width:1200,height:800});expect(resizedDimensions(1600,2400)).toEqual({width:800,height:1200});expect(resizedDimensions(640,480)).toEqual({width:640,height:480});});
 it('mixes products round-robin and deduplicates shared review IDs',()=>{
  const disc1=row('disc-1',['disc-1.webp'],0),disc2=row('disc-2',['disc-2.webp'],1);
  const dana1=row('dana-1',['dana-1.webp'],0),sticker1=row('sticker-1',['sticker-1.webp'],0);
  expect(mixPhotoReviews([[disc1,disc2],[dana1],[sticker1,disc2]]).map(r=>r.id)).toEqual(['disc-1','dana-1','sticker-1','disc-2']);
 });
 it('keeps reviews visible when photo URL signing transiently fails',async()=>{
  const rpcSpy=vi.spyOn(supabase,'rpc').mockResolvedValue({data:[row('r1',['p1.webp'],0,5)],error:null} as never);
  const fromSpy=vi.spyOn(supabase.storage,'from').mockReturnValue({createSignedUrls:vi.fn().mockResolvedValue({data:null,error:new Error('storage busy')})} as never);
  try {
   const result=await fetchProductPhotoReviews('prod-1');
   expect(result).toHaveLength(1);
   expect(result[0]?.customer_name).toBe('ნინო კ.');
   expect(result[0]?.photos).toEqual([]);
  } finally { rpcSpy.mockRestore(); fromSpy.mockRestore(); }
 });
});