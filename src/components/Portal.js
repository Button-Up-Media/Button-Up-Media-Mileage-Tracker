"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Renders fixed overlays (sheets, the trip total bar, the done screen) straight into <body>.
// Page content fades and slides in with a transform, and a transformed parent would pin
// position:fixed children to itself instead of to the screen.
export default function Portal({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
