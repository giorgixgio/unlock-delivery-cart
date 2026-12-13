import { act, renderHook, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useVisualViewportSheet } from "@/hooks/useVisualViewportSheet";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("checkout visible viewport", () => {
  it("keeps the sheet above a keyboard, including Safari viewport panning", () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("innerHeight", 800);
    const { result } = renderHook(() => useVisualViewportSheet(true));
    expect(result.current.style.bottom).toBe(0);
    act(() => { viewport.height = 350; viewport.offsetTop = 40; viewport.dispatchEvent(new Event("resize")); });
    expect(result.current.style.bottom).toBe(410);
    expect(result.current.style.maxHeight).toBe("min(80dvh, 338px)");
    expect(result.current.compact).toBe(true);
    act(() => { viewport.height = 800; viewport.offsetTop = 0; viewport.dispatchEvent(new Event("scroll")); });
    expect(result.current.style.bottom).toBe(0);
    expect(result.current.compact).toBe(false);
  });

  it("sizes the address step to the visible height and clears on close", () => {
    vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), { height: 360, offsetTop: 0 }));
    vi.stubGlobal("innerHeight", 800);
    const { result, rerender } = renderHook(({ open }) => useVisualViewportSheet(open, true), { initialProps: { open: true } });
    expect(result.current.style.height).toBe(360);
    expect(result.current.style.bottom).toBe(440);
    rerender({ open: false });
    expect(result.current.style).toBeUndefined();
  });

  it("falls back to the window size without VisualViewport", () => {
    vi.stubGlobal("visualViewport", undefined);
    vi.stubGlobal("innerHeight", 700);
    const { result } = renderHook(() => useVisualViewportSheet(true, true));
    expect(result.current.style.height).toBe(700);
    expect(result.current.style.bottom).toBe(0);
  });
});