"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Portal from "./Portal";

// Bottom sheet: slides up, closes on the scrim, Escape, the X, or a swipe down on the handle.
export default function Sheet({ title, onClose, children, back }) {
  const [closing, setClosing] = useState(false);
  const startY = useRef(null);
  const ref = useRef(null);
  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 200);
  }, [onClose]);
  useEffect(() => {
    const key = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector("input,button")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [close]);
  const down = (e) => (startY.current = e.touches[0].clientY);
  const up = (e) => {
    if (startY.current !== null && e.changedTouches[0].clientY - startY.current > 60) close();
    startY.current = null;
  };
  return (
    <Portal>
      <div className={"scrim" + (closing ? " closing" : "")} onClick={close} />
      <div ref={ref} className={"sheet" + (closing ? " closing" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <div onTouchStart={down} onTouchEnd={up}>
          <div className="grab" />
          <div className="sh">
            {back && (
              <button className="icon-btn" type="button" onClick={back} aria-label="Back"><Icon name="left" /></button>
            )}
            <h2>{title}</h2>
            <button className="icon-btn" type="button" onClick={close} aria-label="Close"><Icon name="x" /></button>
          </div>
        </div>
        <div className="sb">{children}</div>
      </div>
    </Portal>
  );
}
