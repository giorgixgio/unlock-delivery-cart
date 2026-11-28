import { act, cleanup, render } from '@testing-library/react';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInlineOrderVisibility } from '@/hooks/useInlineOrderVisibility';

let notify: IntersectionObserverCallback;
const observe = vi.fn();
const unobserve = vi.fn();
const disconnect = vi.fn();
let visible = false;
function Page({ second = true }: { second?: boolean }) {
  const state = useInlineOrderVisibility();
  visible = state.inlineVisible;
  return <div ref={state.pageRef}><button data-inline-order />{second && <button data-inline-order />}</div>;
}
function intersect(el: Element, on: boolean) {
  act(() => notify([{ target: el, isIntersecting: on, intersectionRatio: on ? 0.1 : 0 } as IntersectionObserverEntry], {} as IntersectionObserver));
}
beforeEach(() => {
  observe.mockClear(); unobserve.mockClear(); disconnect.mockClear();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { notify = cb; }
    observe = observe; unobserve = unobserve; disconnect = disconnect;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('inline order visibility', () => {
  it('hides the sticky bar while any button is visible, not just the last observer entry', () => {
    const { container } = render(<Page />);
    const [a, b] = container.querySelectorAll('button');
    intersect(a, true); expect(visible).toBe(true);
    intersect(b, true); intersect(a, false); expect(visible).toBe(true);
    intersect(b, false); expect(visible).toBe(false);
  });
  it('observes lazy-mounted buttons and releases visibility when a button is removed', async () => {
    const { container, rerender } = render(<Page second={false} />);
    rerender(<Page />);
    const b = container.querySelectorAll('button')[1];
    await waitFor(() => expect(observe).toHaveBeenCalledWith(b));
    intersect(b, true); expect(visible).toBe(true);
    rerender(<Page second={false} />);
    await waitFor(() => expect(visible).toBe(false));
    expect(unobserve).toHaveBeenCalledWith(b);
  });
  it('does not let a late callback for a removed button hide the sticky bar', async () => {
    const { container, rerender } = render(<Page />);
    const b = container.querySelectorAll('button')[1];
    rerender(<Page second={false} />);
    await waitFor(() => expect(unobserve).toHaveBeenCalledWith(b));
    intersect(b, true); expect(visible).toBe(false);
  });
  it('disconnects on navigation', () => {
    const { unmount } = render(<Page />);
    unmount(); expect(disconnect).toHaveBeenCalledTimes(1);
  });
});