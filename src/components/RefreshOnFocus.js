"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// When the app comes back to the screen after a while, fetch fresh numbers once. No timers while it's open,
// so the phone's radio and CPU stay asleep.
export default function RefreshOnFocus({ after = 60000 }) {
  const router = useRouter();
  useEffect(() => {
    let hidden = 0;
    const on = () => {
      if (document.visibilityState === "hidden") hidden = Date.now();
      else if (hidden && Date.now() - hidden > after) router.refresh();
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [router, after]);
  return null;
}
