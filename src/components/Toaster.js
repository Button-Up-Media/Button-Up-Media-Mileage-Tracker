"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export default function Toaster() {
  const [t, setT] = useState(null);
  const timer = useRef(0);
  useEffect(() => {
    const on = (e) => {
      clearTimeout(timer.current);
      setT({ ...e.detail, key: Date.now() });
      timer.current = setTimeout(() => setT(null), e.detail.bad ? 4200 : 2600);
    };
    window.addEventListener("mileage:toast", on);
    return () => window.removeEventListener("mileage:toast", on);
  }, []);
  if (!t) return null;
  return (
    <div key={t.key} className={"toast" + (t.bad ? " bad" : "")} role="status" aria-live="polite">
      <Icon name={t.bad ? "x" : "check"} stroke={3} />
      {t.text}
    </div>
  );
}
