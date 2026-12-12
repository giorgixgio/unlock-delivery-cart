import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';

export const REVIEW_SOURCES = ['facebook', 'instagram', 'tiktok', 'whatsapp', 'phone_call', 'sms', 'website', 'other'] as const;
export const reviewSchema = z.object({
  customer_name: z.string().trim().min(1, 'შეიყვანეთ სახელი').max(100),
  city: z.string().trim().max(100), rating: z.number().int().min(1).max(5),
  review_text: z.string().trim().max(5000), source: z.enum(REVIEW_SOURCES),
  review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  photo_urls: z.array(z.string()).max(5, 'მაქსიმუმ 5 ფოტო'),
});
export type ReviewDraft = z.infer<typeof reviewSchema>;
export type PhotoReview = ReviewDraft & { id: string; sort_order: number; is_visible?: boolean; photos?: string[] };
export const REVIEW_BUCKET = 'product-review-photos';
export function orderPhotoReviews(rows: PhotoReview[]) {
  return [...rows].sort((a,b) => Number(b.photo_urls.length > 0)-Number(a.photo_urls.length > 0) || a.sort_order-b.sort_order || b.review_date.localeCompare(a.review_date) || a.id.localeCompare(b.id));
}
export function reviewSummary(rows: PhotoReview[]) {
  return { count: rows.length, average: rows.length ? rows.reduce((sum,r)=>sum+r.rating,0)/rows.length : 0 };
}
export function resizedDimensions(width: number, height: number) {
  const scale = Math.min(1, 1200 / Math.max(width, height));
  return { width: Math.round(width*scale), height: Math.round(height*scale) };
}
export async function compressReviewPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw Error('აირჩიეთ ფოტო');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const size = resizedDimensions(bitmap.width, bitmap.height);
    canvas.width = size.width; canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw Error('ფოტო ვერ დამუშავდა');
    context.drawImage(bitmap,0,0,size.width,size.height);
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob ? resolve(blob) : reject(Error('ფოტო ვერ დამუშავდა')), 'image/webp', 0.82));
  } finally { bitmap.close(); }
}
export async function signReviewPhotos(paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return new Map<string,string>();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { data, error } = await supabase.storage.from(REVIEW_BUCKET).createSignedUrls(unique, 3600);
      if (!error && data) {
        return new Map(data.flatMap(row => row.path && row.signedUrl ? [[row.path, row.signedUrl] as const] : []));
      }
    } catch {
      // Retry once below, then degrade gracefully so text reviews still render.
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
  }
  return new Map<string,string>();
}
export async function fetchProductPhotoReviews(productId: string): Promise<PhotoReview[]> {
  const { data,error } = await supabase.rpc('product_photo_review_feed',{p_product_id:productId});
  if (error) throw error;
  const rows = (data ?? []) as unknown as PhotoReview[];
  const urls = await signReviewPhotos(rows.flatMap(r=>r.photo_urls));
  return orderPhotoReviews(rows).map(r=>({...r,photos:r.photo_urls.flatMap(p=>urls.get(p) ? [urls.get(p) ?? ''] : [])}));
}

/** Round-robin products so a shared slider never groups all reviews by one item. */
export function mixPhotoReviews(groups: PhotoReview[][]): PhotoReview[] {
  const mixed: PhotoReview[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < Math.max(0, ...groups.map((group) => group.length)); index++) {
    for (const group of groups) {
      const review = group[index];
      if (review && !seen.has(review.id)) {
        seen.add(review.id);
        mixed.push(review);
      }
    }
  }
  return mixed;
}

export async function fetchProductsPhotoReviews(productIds: string[]): Promise<PhotoReview[]> {
  const ids = [...new Set(productIds.filter(Boolean))];
  const groups = await Promise.all(ids.map(fetchProductPhotoReviews));
  return mixPhotoReviews(groups);
}