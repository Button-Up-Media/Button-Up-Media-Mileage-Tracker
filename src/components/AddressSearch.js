"use client";
import { useEffect, useRef, useState } from "react";
import { api, uuid } from "@/client/api";
import Icon from "./Icon";

// Type an address or a place name, pick it from the list. The server signs the result, so only picked places count.
export default function AddressSearch({ value, onPick, placeholder = "Search an address or place", near, autoFocus = false, label }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const session = useRef(uuid());
  const seq = useRef(0);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 3) {
      setItems([]);
      setNote("");
      return;
    }
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const d = await api("/api/places/suggest", { q: text, session: session.current, near });
        if (n !== seq.current) return;
        setItems(d.items || []);
        setNote(d.error || (d.items?.length ? d.hint || "" : "Nothing found. Try the full street address with the ZIP code."));
      } catch (e) {
        if (n === seq.current) setNote(e.message);
      } finally {
        if (n === seq.current) setBusy(false);
      }
    }, 320);
    return () => clearTimeout(t);
  }, [q, near]);

  async function pick(it) {
    setBusy(true);
    try {
      const place = it.place || (await api("/api/places/detail", { id: it.id, session: session.current })).place;
      session.current = uuid();
      setQ("");
      setItems([]);
      onPick({ ...place, name: place.name || it.main });
    } catch (e) {
      setNote(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (value) {
    return (
      <div className="picked">
        <span className="pin"><Icon name="pin" /></span>
        <div>
          <b>{value.name || value.address.split(",")[0]}</b>
          <small>{value.address}</small>
        </div>
        <button className="btn xs dark" type="button" onClick={() => onPick(null)}>Change</button>
      </div>
    );
  }

  return (
    <div className="ac">
      <div className="search">
        <Icon name="search" />
        <input className="input" type="search" inputMode="search" autoComplete="off" enterKeyHint="search" aria-label={label || placeholder}
          placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} />
      </div>
      {items.length > 0 && (
        <ul className="ac-list" role="listbox">
          {items.map((it) => (
            <li key={it.id}>
              <button type="button" onClick={() => pick(it)} disabled={busy}>
                <span className="pin"><Icon name="pin" /></span>
                <span><b>{it.main}</b><small>{it.secondary}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="ac-note">{note}</p>}
      {busy && !items.length && !note && <p className="ac-note">Searching…</p>}
    </div>
  );
}
