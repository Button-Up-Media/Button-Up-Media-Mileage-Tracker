"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import Mark from "./Mark";

const ME = [
  { href: "/", label: "Home", icon: "home", match: (p) => p === "/" },
  { href: "/log", label: "Log trip", icon: "plus", match: (p) => p.startsWith("/log") },
  { href: "/trips", label: "Trips", icon: "list", match: (p) => p.startsWith("/trips") },
  { href: "/me", label: "Me", icon: "user", match: (p) => p.startsWith("/me") },
];
const ADMIN = [
  { href: "/admin", label: "Payroll", icon: "dollar", match: (p) => p === "/admin" },
  { href: "/admin/trips", label: "Trips", icon: "list", match: (p) => p.startsWith("/admin/trips") },
  { href: "/admin/clients", label: "Clients", icon: "building", match: (p) => p.startsWith("/admin/clients") },
  { href: "/admin/team", label: "Team", icon: "people", match: (p) => p.startsWith("/admin/team") },
  { href: "/admin/settings", label: "Settings", icon: "gear", match: (p) => p.startsWith("/admin/settings") },
];

// Phones: tabs along the bottom, one yellow pill sliding under the current tab.
// Wide screens: the same links become a sidebar, with the logo and the Admin / My trips switch on top.
export default function TabBar({ admin = false }) {
  const path = usePathname() || "/";
  // Counts moves between pages since the app opened, so a Back link knows whether there's anywhere to step back to.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else window.__mileageMoves = (window.__mileageMoves || 0) + 1;
  }, [path]);
  const side = path.startsWith("/admin") ? "admin" : "me";
  const tabs = side === "admin" ? ADMIN : ME;
  const at = tabs.findIndex((t) => t.match(path));
  // The trip form has its own bottom bar on phones, so the tabs step aside there (the sidebar stays on wide screens).
  const onLog = path.startsWith("/log");
  return (
    <nav className={"tabs" + (onLog ? " onlog" : "")} aria-label="Sections">
      <div className="side-top">
        <Link className="side-brand" href={side === "admin" ? "/admin" : "/"} aria-label="Mileage home">
          <Mark />
          <span><b>Mileage</b><small>Button Up Media</small></span>
        </Link>
        {admin && (
          <div className="mode">
            <Link href="/admin" aria-current={side === "admin" ? "page" : undefined}>Admin</Link>
            <Link href="/" aria-current={side === "me" ? "page" : undefined}>My trips</Link>
          </div>
        )}
      </div>
      <div className="in" style={{ "--n": tabs.length, "--at": Math.max(at, 0) }}>
        <span className={"ind" + (at < 0 ? " off" : "")} aria-hidden="true" />
        {tabs.map((t, i) => (
          <Link key={t.href} href={t.href} aria-current={i === at ? "page" : undefined} prefetch={true}>
            <Icon name={t.icon} stroke={i === at ? 2.4 : 2} />
            {t.label}
          </Link>
        ))}
      </div>
      {side === "admin" && (
        <Link className="btn side-log" href="/log"><Icon name="plus" stroke={2.6} /> Log a trip</Link>
      )}
    </nav>
  );
}
