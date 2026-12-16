"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Mark from "./Mark";

// Top of every signed-in page. Admins get a switch between the admin side and their own trips.
export default function Brand({ admin = false }) {
  const path = usePathname() || "/";
  if (path.startsWith("/log")) return null;
  const side = path.startsWith("/admin") ? "admin" : "me";
  return (
    <header className="brandbar">
      <Link className="home" href={side === "admin" ? "/admin" : "/"} aria-label="Mileage home">
        <Mark />
        <b>Mileage</b>
      </Link>
      {!admin && <small>Button Up Media</small>}
      <span className="sp" />
      {admin && (
        <nav className="mode" aria-label="Switch side">
          <Link href="/admin" aria-current={side === "admin" ? "page" : undefined}>Admin</Link>
          <Link href="/" aria-current={side === "me" ? "page" : undefined}>My trips</Link>
        </nav>
      )}
    </header>
  );
}
