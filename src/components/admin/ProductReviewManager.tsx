import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Star, Plus, Pencil, Trash2, ArrowUp, ArrowDown, Upload, X, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { compressReviewPhoto, REVIEW_BUCKET, REVIEW_SOURCES, reviewSchema, signReviewPhotos, type PhotoReview, type ReviewDraft } from '@/lib/productPhotoReviews';

type Target = { productId:string; title:string; sku:string };
const newDraft = ():ReviewDraft=>({customer_name:'',city:'',rating:5,review_text:'',source:'facebook',review_date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tbilisi'}).format(new Date()),photo_urls:[]});
export default function ProductReviewManager({ product,onClose }: {product:Target;onClose:()=>void}) {
  const client=useQueryClient(); const {toast}=useToast();
  const [draft,setDraft]=useState<ReviewDraft | null>(null);
  const [editing,setEditing]=useState<PhotoReview | null>(null);
  const [uploads,setUploads]=useState<{blob:Blob;url:string}[]>([]);
  const uploadRef=useRef(uploads); uploadRef.current=uploads;
  const fileInput=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false); const [processing,setProcessing]=useState(false);
  const [deleting,setDeleting]=useState<PhotoReview | null>(null);
  const {data:reviews=[],isLoading,error}=useQuery({queryKey:['admin-product-photo-reviews',product.productId],queryFn:async()=>{
    const {data,error}=await supabase.from('product_reviews').select('*').eq('product_id',product.productId).not('review_channel','is',null).order('sort_order').order('review_date',{ascending:false}).order('id');
    if(error)throw error;
    const rows=(data??[]).map(r=>({id:r.id,customer_name:r.customer_display_name,city:r.city,rating:r.rating,review_text:r.text,source:r.review_channel ?? 'other',review_date:r.review_date,photo_urls:r.photo_urls as string[],sort_order:r.sort_order,is_visible:r.is_visible}));
    const urls=await signReviewPhotos(rows.flatMap(r=>r.photo_urls));
    return rows.map(r=>({...r,photos:r.photo_urls.map(p=>urls.get(p)??'')})) as PhotoReview[];
  }});
  useEffect(()=>()=>{uploadRef.current.forEach(u=>URL.revokeObjectURL(u.url));},[]);
  const clearForm=()=>{uploads.forEach(u=>URL.revokeObjectURL(u.url));setUploads([]);setDraft(null);setEditing(null);};
  const refresh=async()=>{await Promise.all([client.invalidateQueries({queryKey:['admin-product-photo-reviews',product.productId]}),client.invalidateQueries({queryKey:['product-photo-review-counts']}),client.invalidateQueries({queryKey:['product-photo-reviews',product.productId]})]);};
  const run=async(action:()=>Promise<void>)=>{setBusy(true);try{await action();await refresh();}catch(e){toast({title:'ვერ შეინახა',description:e instanceof Error?e.message:String(e),variant:'destructive'});}finally{setBusy(false);}};
  const addPhotos=async(files:File[])=>{
    if(!draft || processing || busy)return;
    if(draft.photo_urls.length+uploads.length+files.length>5){toast({title:'მაქსიმუმ 5 ფოტო',variant:'destructive'});return;}
    setProcessing(true);const added:{blob:Blob;url:string}[]=[];
    try{for(const file of files){const blob=await compressReviewPhoto(file);added.push({blob,url:URL.createObjectURL(blob)});}setUploads(old=>[...old,...added]);}
    catch(e){added.forEach(u=>URL.revokeObjectURL(u.url));toast({title:'ფოტო ვერ აიტვირთა',description:e instanceof Error?e.message:String(e),variant:'destructive'});}finally{setProcessing(false);}
  };
  const save=()=>run(async()=>{
    if(!draft)return;
    const parsed=reviewSchema.parse({...draft,photo_urls:[...draft.photo_urls,...uploads.map(()=> 'pending')]});
    const newPaths:string[]=[];
    let saved=false;
    try{
      const {data:session,error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!session.user)throw Error('გაიარეთ ავტორიზაცია');
      for(const upload of uploads){const path=`${product.productId}/${crypto.randomUUID()}.webp`;const {error}=await supabase.storage.from(REVIEW_BUCKET).upload(path,upload.blob,{contentType:'image/webp'});if(error)throw error;newPaths.push(path);}
      const values={product_id:product.productId,product_sku:product.sku,customer_display_name:parsed.customer_name,city:parsed.city,rating:parsed.rating,text:parsed.review_text,photo_urls:[...draft.photo_urls,...newPaths],review_channel:parsed.source,review_date:parsed.review_date,source:'manual_import',status:'pending'};
      const result=editing ? await supabase.from('product_reviews').update(values).eq('id',editing.id).select('id').single() : await supabase.from('product_reviews').insert({...values,sort_order:Math.max(0,...reviews.map(r=>r.sort_order))+1,created_by:session.user.id}).select('id').single();
      if(result.error)throw result.error;saved=true;
      const removed=editing?.photo_urls.filter(p=>!draft.photo_urls.includes(p))??[];
      if(removed.length){const {error}=await supabase.storage.from(REVIEW_BUCKET).remove(removed);if(error)toast({title:'შეფასება შენახულია; ძველი ფოტოს წაშლა ვერ მოხერხდა',variant:'destructive'});}
      clearForm();toast({title:'შეფასება შენახულია'});
    }finally{if(!saved && newPaths.length)await supabase.storage.from(REVIEW_BUCKET).remove(newPaths);}
  });
  const reorder=(index:number,delta:number)=>run(async()=>{const ids=reviews.map(r=>r.id);[ids[index],ids[index+delta]]=[ids[index+delta],ids[index]];const {error}=await supabase.rpc('reorder_product_photo_reviews',{p_product_id:product.productId,p_ids:ids});if(error)throw error;});
  const remove=()=>run(async()=>{if(!deleting)return;const {error}=await supabase.from('product_reviews').delete().eq('id',deleting.id).select('id').single();if(error)throw error;if(deleting.photo_urls.length){const {error:photoError}=await supabase.storage.from(REVIEW_BUCKET).remove(deleting.photo_urls);if(photoError)toast({title:'შეფასება წაიშალა; ფოტოს წაშლა ვერ მოხერხდა',variant:'destructive'});}setDeleting(null);});
  return <Dialog open onOpenChange={open=>{if(!open && !busy && !processing)onClose();}}><DialogContent className="w-[calc(100%-1rem)] max-w-2xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6">
    <DialogHeader><DialogTitle className="pr-8 break-words text-lg">შეფასებები — {product.title}</DialogTitle></DialogHeader>
    {!draft ? <>
      <Button onClick={()=>setDraft(newDraft())} className="w-full sm:w-auto gap-2"><Plus className="w-4 h-4"/>შეფასების დამატება</Button>
      {isLoading && <Loader2 className="animate-spin"/>}{error && <p role="alert" className="text-destructive">შეფასებები ვერ ჩაიტვირთა</p>}
      {!isLoading && !error && !reviews.length && <p className="py-5 text-muted-foreground">ჯერ შეფასებები არ არის</p>}
      <div className="space-y-3">{reviews.map((review,index)=><article key={review.id} className="border border-border rounded-lg p-3 space-y-3">
        <div className="flex gap-3">{review.photos?.[0] && <img src={review.photos[0]} alt="" className="w-16 h-16 rounded object-cover shrink-0"/>}<div className="min-w-0 flex-1"><p className="font-bold break-words">{review.customer_name}{review.city && ` · ${review.city}`}</p><p className="text-sm text-muted-foreground">{'★'.repeat(review.rating)} · {review.source} · {review.review_date}</p><p className="text-sm line-clamp-2 break-words">{review.review_text}</p></div></div>
        <div className="flex flex-wrap justify-between items-center gap-2"><label className="flex gap-2 items-center text-sm"><Switch aria-label={`${review.customer_name} — ხილვადობა`} checked={review.is_visible} disabled={busy} onCheckedChange={visible=>run(async()=>{const {error}=await supabase.from('product_reviews').update({is_visible:visible}).eq('id',review.id).select('id').single();if(error)throw error;})}/>{review.is_visible?'ჩანს':'დამალულია'}</label><div className="flex gap-1">
          <Button variant="outline" size="icon" title="ზემოთ" aria-label="ზემოთ" disabled={busy || index===0} onClick={()=>reorder(index,-1)}><ArrowUp className="w-4 h-4"/></Button>
          <Button variant="outline" size="icon" title="ქვემოთ" aria-label="ქვემოთ" disabled={busy || index===reviews.length-1} onClick={()=>reorder(index,1)}><ArrowDown className="w-4 h-4"/></Button>
          <Button variant="outline" size="icon" title="რედაქტირება" aria-label={`${review.customer_name} — რედაქტირება`} disabled={busy} onClick={()=>{setEditing(review);setDraft({...review});}}><Pencil className="w-4 h-4"/></Button>
          <Button variant="outline" size="icon" title="წაშლა" aria-label={`${review.customer_name} — წაშლა`} disabled={busy} onClick={()=>setDeleting(review)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
        </div></div>
      </article>)}</div>
    </> : <form className="space-y-4" onSubmit={e=>{e.preventDefault();void save();}}>
      <div className="grid sm:grid-cols-2 gap-3"><label className="space-y-1 block">მომხმარებლის სახელი<Input aria-label="მომხმარებლის სახელი" className="text-base" maxLength={100} required value={draft.customer_name} onChange={e=>setDraft({...draft,customer_name:e.target.value})}/></label><label className="space-y-1 block">ქალაქი<Input aria-label="ქალაქი" className="text-base" maxLength={100} value={draft.city} onChange={e=>setDraft({...draft,city:e.target.value})}/></label></div>
      <fieldset><legend className="mb-1">შეფასება</legend><div className="flex gap-1">{[1,2,3,4,5].map(r=><Button key={r} type="button" variant="ghost" size="icon" aria-label={`${r} ვარსკვლავი`} aria-pressed={draft.rating===r} onClick={()=>setDraft({...draft,rating:r})}><Star className={`w-7 h-7 ${r<=draft.rating?'fill-primary text-primary':'text-muted-foreground'}`}/></Button>)}</div></fieldset>
      <label className="space-y-1 block">შეფასების ტექსტი<Textarea aria-label="შეფასების ტექსტი" className="text-base min-h-24" maxLength={5000} value={draft.review_text} onChange={e=>setDraft({...draft,review_text:e.target.value})}/></label>
      <div className="grid sm:grid-cols-2 gap-3"><div><label className="block mb-1">წყარო</label><Select value={draft.source} onValueChange={source=>setDraft({...draft,source:source as ReviewDraft['source']})}><SelectTrigger aria-label="წყარო" className="text-base"><SelectValue/></SelectTrigger><SelectContent>{REVIEW_SOURCES.map(source=><SelectItem key={source} value={source}>{source}</SelectItem>)}</SelectContent></Select></div><label className="block space-y-1">შეფასების თარიღი<Input type="date" aria-label="შეფასების თარიღი" required className="text-base" value={draft.review_date} onChange={e=>setDraft({...draft,review_date:e.target.value})}/></label></div>
      <div className="border border-dashed border-border rounded-lg p-3 space-y-3" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void addPhotos(Array.from(e.dataTransfer.files));}}>
        <div className="flex justify-between items-center"><span>ფოტოები ({draft.photo_urls.length+uploads.length}/5)</span><Button type="button" variant="outline" disabled={busy || processing || draft.photo_urls.length+uploads.length>=5} className="gap-2" onClick={()=>fileInput.current?.click()}>{processing?<Loader2 className="w-4 h-4 animate-spin"/>:<Upload className="w-4 h-4"/>}ფოტო</Button></div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={e=>{void addPhotos(Array.from(e.target.files??[]));e.target.value='';}}/>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">{draft.photo_urls.map(path=><div key={path} className="relative"><img alt="შეფასების ფოტო" src={editing?.photos?.[editing.photo_urls.indexOf(path)]} className="w-full aspect-square object-cover rounded"/><Button type="button" size="icon" variant="secondary" aria-label="ფოტოს მოცილება" className="absolute top-0 right-0 w-7 h-7" onClick={()=>setDraft({...draft,photo_urls:draft.photo_urls.filter(p=>p!==path)})}><X className="w-4 h-4"/></Button></div>)}{uploads.map((u,index)=><div key={u.url} className="relative"><img alt="ახალი ფოტო" src={u.url} className="w-full aspect-square object-cover rounded"/><Button type="button" size="icon" variant="secondary" aria-label="ფოტოს მოცილება" className="absolute top-0 right-0 w-7 h-7" onClick={()=>{URL.revokeObjectURL(u.url);setUploads(old=>old.filter((_,i)=>i!==index));}}><X className="w-4 h-4"/></Button></div>)}</div>
      </div>
      <div className="flex gap-2"><Button type="button" variant="outline" disabled={busy || processing} onClick={clearForm}>უკან</Button><Button type="submit" className="flex-1" disabled={busy || processing}>{busy?'ინახება…':'შენახვა'}</Button></div>
    </form>}
    <Dialog open={!!deleting} onOpenChange={open=>{if(!open && !busy)setDeleting(null);}}><DialogContent className="w-[calc(100%-2rem)] max-w-sm"><DialogHeader><DialogTitle>წავშალოთ შეფასება?</DialogTitle></DialogHeader><p>{deleting?.customer_name}</p><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>setDeleting(null)}>არა</Button><Button variant="destructive" disabled={busy} onClick={remove}>წაშლა</Button></div></DialogContent></Dialog>
  </DialogContent></Dialog>;
}