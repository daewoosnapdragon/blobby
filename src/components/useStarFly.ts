'use client';
import { useEffect, useRef, useState } from 'react';

/** How many stars fly to the counter on a done screen. */
export const FLY = 5;

/**
 * The done-screen star flight (lesson and night): once `saved` is set, FLY stars fly from `source` to the counter in
 * `pill` (transform only), then `landed` turns true so the counter shows the new total. With nothing to fly (`fly`
 * false), under reduced motion, or without Web Animations, it lands at once.
 */
export function useStarFly(saved: object | null, fly: boolean) {
  const pill = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLSpanElement>(null);
  const flyers = useRef<(SVGSVGElement | null)[]>([]);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!saved) return;
    if (!fly) return setLanded(true);
    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch {}
    const from = source.current?.getBoundingClientRect();
    const to = pill.current?.querySelector('svg')?.getBoundingClientRect();
    const els = flyers.current.filter((x): x is SVGSVGElement => !!x);
    if (reduce || !from || !to || els.length === 0 || typeof els[0].animate !== 'function') return setLanded(true);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const anims = els.map((el, i) => {
      el.style.left = `${from.left + from.width / 2 - 11}px`;
      el.style.top = `${from.top + from.height / 2 - 11}px`;
      // a little arc: each star drifts sideways before it heads for the counter
      const side = (i - (FLY - 1) / 2) * 14;
      return el.animate(
        [
          { transform: 'translate(0, 0) scale(0.6)', visibility: 'visible' },
          { transform: `translate(${side}px, -28px) scale(1.1)`, offset: 0.3, visibility: 'visible' },
          { transform: `translate(${dx}px, ${dy}px) scale(0.8)`, visibility: 'visible' },
        ],
        { duration: 700, delay: 350 + i * 70, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' },
      );
    });
    let cancelled = false;
    anims[anims.length - 1].finished.then(() => {
      if (cancelled) return;
      for (const a of anims) a.cancel();
      setLanded(true);
    }).catch(() => {});
    return () => { cancelled = true; for (const a of anims) a.cancel(); };
    // `fly` is derived from `saved`; the flight runs once per saved result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  return { pill, source, flyers, landed };
}
