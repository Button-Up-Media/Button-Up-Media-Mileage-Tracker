// Makes "Add to Home Screen" open Mileage like an app (full screen, its own icon). iPhone notifications only work
// once it's added this way.
export default function manifest() {
  return {
    name: "Mileage · Button Up Media",
    short_name: "Mileage",
    description: "Log work drives. Get paid for the miles.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c0c0d",
    theme_color: "#0c0c0d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Log a trip", short_name: "Log trip", url: "/log", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}
