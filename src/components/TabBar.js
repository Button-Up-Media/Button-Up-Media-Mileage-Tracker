"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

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

// Bottom tabs. One yellow pill slides under the current tab.
export default function TabBar() {
  const path = usePathname() || "/";
  if (path.startsWith("/log")) return null; // the trip form has its own bottom bar
  const tabs = path.startsWith("/admin") ? ADMIN : ME;
  const at = tabs.findIndex((t) => t.match(path));
  return (
    <nav className="tabs" aria-label="Sections">
      <div className="in" style={{ "--n": tabs.length, "--at": Math.max(at, 0) }}>
        <span className={"ind" + (at < 0 ? " off" : "")} aria-hidden="true" />
        {tabs.map((t, i) => (
          <Link key={t.href} href={t.href} aria-current={i === at ? "page" : undefined} prefetch={true}>
            <Icon name={t.icon} stroke={i === at ? 2.4 : 2} />
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
