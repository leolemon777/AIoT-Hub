import { useLayoutEffect, useRef } from 'react';

/**
 * Drop inside any `.seg-bar`: a macOS-style thumb that springs to whichever
 * `.seg-btn.active` is current. Works for wrapped (multi-row) bars too, and
 * follows class changes and resizes without any wiring from the parent.
 */
export default function SegThumb() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const thumb = ref.current;
    const bar = thumb?.parentElement;
    if (!thumb || !bar) return;
    let placed = false;

    const place = () => {
      const active = bar.querySelector<HTMLElement>('.seg-btn.active');
      if (!active) {
        thumb.style.opacity = '0';
        return;
      }
      if (!placed) thumb.style.transition = 'none';
      thumb.style.opacity = '1';
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.height = `${active.offsetHeight}px`;
      thumb.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      if (!placed) {
        void thumb.offsetWidth; // commit the first position without animating
        thumb.style.transition = '';
        placed = true;
      }
    };

    place();
    const mo = new MutationObserver(place);
    mo.observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    const ro = new ResizeObserver(place);
    ro.observe(bar);
    return () => {
      mo.disconnect();
      ro.disconnect();
    };
  }, []);

  return <span ref={ref} className="seg-thumb" aria-hidden="true" />;
}
