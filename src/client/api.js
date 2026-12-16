// fetch wrapper for the app's own JSON API. Throws an Error with a readable message when something goes wrong.
export async function api(path, body = {}, method = "POST") {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new Error("You're offline. Try again when you have signal.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Sign in again");
  }
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

// Toasts: any component can call toast("Saved"). The <Toaster/> in the layout shows them.
export function toast(text, opts = {}) {
  window.dispatchEvent(new CustomEvent("mileage:toast", { detail: { text, bad: Boolean(opts.bad) } }));
}

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
