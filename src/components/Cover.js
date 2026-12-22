import { initials, safeColor } from "@/lib/format";
import Icon from "./Icon";

// Square "album art" for a client (its logo, or its initials on its colour), a custom stop (pin) or a person (round).
// The initials stay underneath the logo, so there's something to look at while it loads or if it can't.
export default function Cover({ name, color, icon, logo, round = false, lg = false, className = "" }) {
  const cls = ["cover", lg && "lg", round && "round", icon ? "c-none" : "c-" + safeColor(color), className].filter(Boolean).join(" ");
  return (
    <span className={cls} aria-hidden="true">
      {icon ? <Icon name={icon} /> : initials(name)}
      {logo && !icon && <img src={logo} alt="" loading="lazy" decoding="async" draggable={false} />}
    </span>
  );
}
