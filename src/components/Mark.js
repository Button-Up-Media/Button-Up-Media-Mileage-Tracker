import { markSvg } from "@/lib/mark";

// The Mileage logo: on yellow like the app icon (tile), or yellow line art on the dark page (bare).
export default function Mark({ bare = false, className = "" }) {
  const svg = bare
    ? markSvg({ ink: "#ffe14d", gap: "#0c0c0d", zoom: 1.05, size: "100%" })
    : markSvg({ ink: "#0c0c0d", gap: "#ffe14d", bg: "#ffe14d", zoom: 1.05, size: "100%" });
  return <span className={className} aria-hidden="true" style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

// Just the car, for the "trip sent" screen.
export function Car({ color = "#0c0c0d", gap = "#ffe14d" }) {
  return (
    <svg viewBox="96 200 322 162" aria-hidden="true">
      <path d="M104 322 L102 292 Q102 270 122 266 L164 260 C184 232 204 214 236 210 L292 210 C318 212 336 230 360 254 L398 262 Q412 266 412 284 L410 322 Z" fill={color} />
      <path d="M180 258 C196 236 212 226 238 224 L252 224 L252 258 Z" fill={gap} />
      <path d="M266 224 L290 224 C308 226 322 238 338 258 L266 258 Z" fill={gap} />
      {[168, 348].map((x) => (
        <g key={x}>
          <circle cx={x} cy="322" r="36" fill={gap} />
          <circle cx={x} cy="322" r="28" fill={color} />
          <circle cx={x} cy="322" r="10" fill={gap} />
        </g>
      ))}
    </svg>
  );
}
