import { useLayoutEffect, useState, type CSSProperties } from "react";

/** Keep checkout sheets inside the area Safari leaves above the keyboard. */
export function useVisualViewportSheet(active: boolean, fullHeight = false) {
  const [viewport, setViewport] = useState<{ height: number; bottom: number; compact: boolean } | null>(null);

  useLayoutEffect(() => {
    if (!active) { setViewport(null); return; }
    const visual = window.visualViewport;
    const update = () => {
      const height = visual?.height ?? window.innerHeight;
      const bottom = Math.max(0, window.innerHeight - height - (visual?.offsetTop ?? 0));
      setViewport({ height, bottom, compact: window.innerHeight - height > 120 });
    };
    update();
    visual?.addEventListener("resize", update);
    visual?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      visual?.removeEventListener("resize", update);
      visual?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [active]);

  const style: CSSProperties | undefined = viewport ? {
    bottom: viewport.bottom,
    maxHeight: fullHeight ? viewport.height : `min(80dvh, ${Math.max(0, viewport.height - 12)}px)`,
    ...(fullHeight ? { height: viewport.height } : {}),
  } : undefined;
  return { style, compact: viewport?.compact ?? false };
}