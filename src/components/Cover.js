import { initials, safeColor } from "@/lib/format";
import Icon from "./Icon";

// Square "album art" for a client (initials on its colour), a custom stop (pin) or a person (round).
export default function Cover({ name, color, icon, round = false, lg = false, className = "" }) {
  const cls = ["cover", lg && "lg", round && "round", icon ? "c-none" : "c-" + safeColor(color), className].filter(Boolean).join(" ");
  return <span className={cls} aria-hidden="true">{icon ? <Icon name={icon} /> : initials(name)}</span>;
}
