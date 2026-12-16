"use client";
import { useEffect, useRef, useState } from "react";

// Counts up to a number when it changes (half a second, then stops). format turns the number into text.
export default function Counter({ value, format = (n) => n.toFixed(1), ms = 550 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current, end = Number(value) || 0;
    if (start === end || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = end;
      setShown(end);
      return;
    }
    let raf, t0;
    const step = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      setShown(start + (end - start) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = end;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = end;
    };
  }, [value, ms]);
  return <>{format(shown)}</>;
}
