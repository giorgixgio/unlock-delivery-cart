import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fetchProductPhotoReviews, fetchProductsPhotoReviews, reviewSummary } from '@/lib/productPhotoReviews';

function ReviewText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const element = textRef.current;
    if (!element || expanded) return;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [text, expanded]);

  return <div className="relative">
    <p ref={textRef} className={`text-sm leading-relaxed break-words ${expanded ? '' : 'line-clamp-4'}`}>{text}</p>
    {overflowing && (expanded
      ? <Button variant="link" className="p-0 h-auto text-sm" aria-expanded={true} onClick={() => setExpanded(false)}>ნაკლები</Button>
      : <div className="product-review-text-fade absolute bottom-0 right-0 flex w-3/5 justify-end items-end pl-8">
          <Button variant="link" className="bg-card pl-1 pr-0 py-0 h-auto text-sm leading-relaxed" aria-expanded={false} onClick={() => setExpanded(true)}>მეტი</Button>
        </div>)}
  </div>;
}

export default function ProductPhotoReviewStrip({ productId, productIds }: { productId?: string; productIds?: string[] }) {
  const ids = productIds ?? [productId ?? ''];
  const { data: reviews = [] } = useQuery({
    queryKey: productIds ? ['product-photo-reviews','mixed',...ids] : ['product-photo-reviews',productId],
    queryFn: () => productIds ? fetchProductsPhotoReviews(ids) : fetchProductPhotoReviews(productId ?? ''),
    enabled: productIds ? ids.some(Boolean) : !!productId,
    staleTime:10*60*1000,gcTime:30*60*1000,refetchOnWindowFocus:false,refetchOnReconnect:true,retry:3,retryDelay:(attempt)=>Math.min(800*2**attempt,4000),
  });
  const [lightbox,setLightbox] = useState<{photos:string[];index:number;name:string} | null>(null);
  const [touchStart,setTouchStart] = useState<number | null>(null);
  if (!reviews.length) return null;
  const summary = reviewSummary(reviews);
  const move = (delta:number) => setLightbox(current=>current ? {...current,index:(current.index+delta+current.photos.length)%current.photos.length} : null);
  return <section aria-label="მომხმარებლების ფოტო შეფასებები" className="landing-policy-panel py-4 min-w-0">
    <h2 className="text-base font-bold flex items-center gap-2"><Star className="w-5 h-5 fill-primary text-primary"/>{summary.average.toFixed(1)} · {summary.count} შეფასება</h2>
    <div className="mt-3 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2" tabIndex={0}>
      {reviews.map(review=><article key={review.id} className="snap-start shrink-0 w-[76%] sm:w-64 rounded-lg border border-border bg-card text-card-foreground overflow-hidden">
        {!!review.photos?.length && <Button variant="ghost" className="p-0 h-auto w-full rounded-none" aria-label={`${review.customer_name} — ფოტოების ნახვა`} onClick={()=>setLightbox({photos:review.photos ?? [],index:0,name:review.customer_name})}>
          <img src={review.photos[0]} alt={`${review.customer_name} — პროდუქტის ფოტო`} loading="lazy" decoding="async" className="w-full aspect-[4/3] object-cover"/>
        </Button>}
        <div className="p-3 space-y-1.5">
          <p className="font-bold text-sm break-words">{review.customer_name}{review.city && <span className="font-normal text-muted-foreground"> · {review.city}</span>}</p>
          <p aria-label={`${review.rating} / 5`} className="flex gap-0.5">{Array.from({length:5},(_,i)=><Star key={i} className={`w-4 h-4 ${i<review.rating?'fill-primary text-primary':'text-muted-foreground'}`}/>)}</p>
          {review.review_text && <ReviewText text={review.review_text}/>}
        </div>
      </article>)}
    </div>
    <Dialog open={!!lightbox} onOpenChange={open=>{if(!open)setLightbox(null);}}>
      <DialogContent className="w-full max-w-4xl max-h-[95dvh] bg-background p-4">
        <DialogHeader><DialogTitle className="pr-8">{lightbox?.name}</DialogTitle></DialogHeader>
        {lightbox && <><div onTouchStart={e=>setTouchStart(e.touches[0]?.clientX ?? null)} onTouchEnd={e=>{const end=e.changedTouches[0]?.clientX;if(touchStart!==null && end!==undefined && Math.abs(end-touchStart)>40)move(end<touchStart?1:-1);setTouchStart(null);}}>
          <img src={lightbox.photos[lightbox.index]} alt={`${lightbox.name} — ფოტო ${lightbox.index+1}`} className="w-full h-[65dvh] object-contain"/>
        </div>{lightbox.photos.length>1 && <div className="flex items-center justify-center gap-5"><Button variant="outline" size="icon" aria-label="წინა ფოტო" onClick={()=>move(-1)}><ChevronLeft/></Button><span>{lightbox.index+1} / {lightbox.photos.length}</span><Button variant="outline" size="icon" aria-label="შემდეგი ფოტო" onClick={()=>move(1)}><ChevronRight/></Button></div>}</>}
      </DialogContent>
    </Dialog>
  </section>;
}