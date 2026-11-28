import { useEffect, useRef, useState } from 'react';

/** Observe actual inline buttons, including buttons mounted by lazy presentations. */
export function useInlineOrderVisibility() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [inlineVisible, setInlineVisible] = useState(false);
  useEffect(() => {
    const root = pageRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observed = new Map<Element, boolean>();
    const publish = () => setInlineVisible([...observed.values()].some(Boolean));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (observed.has(entry.target)) observed.set(entry.target, entry.isIntersecting && entry.intersectionRatio > 0);
      }
      publish();
    }, { threshold: 0 });
    const sync = () => {
      for (const el of observed.keys()) {
        if (!root.contains(el)) { observer.unobserve(el); observed.delete(el); }
      }
      root.querySelectorAll('[data-inline-order]').forEach(el => {
        if (!observed.has(el)) { observed.set(el, false); observer.observe(el); }
      });
      publish();
    };
    sync();
    const mutations = new MutationObserver(sync);
    mutations.observe(root, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); };
  }, []);
  return { pageRef, inlineVisible };
}