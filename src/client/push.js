// Turning notifications on for this device. Shared by the Me tab, the setup steps and the home screen nudge.
import { api } from "./api";
import { b64, deviceLabel, swRegistration } from "./device";

export async function enablePush() {
  const reg = await swRegistration();
  const { key } = await api("/api/push", { action: "key" });
  // Subscribing straight from the tap is what lets iPhone show its permission prompt.
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  await api("/api/push", { action: "subscribe", subscription: sub.toJSON(), label: deviceLabel() });
  api("/api/push", { action: "test", endpoint: sub.endpoint }).catch(() => {});
  return sub;
}
