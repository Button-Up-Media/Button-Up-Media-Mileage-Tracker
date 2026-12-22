"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "./Icon";

// "Back" at the top of a detail page. An installed phone app has no browser back button, so the page brings its own.
// After moving around in the app it steps back (the list keeps its filters); on a cold open it goes to the list.
export default function BackLink({ href }) {
  const router = useRouter();
  return (
    <Link className="backlink" href={href} onClick={(e) => {
      if (window.__mileageMoves > 0) {
        e.preventDefault();
        router.back();
      }
    }}>
      <Icon name="left" size={18} stroke={2.6} /> Back
    </Link>
  );
}
