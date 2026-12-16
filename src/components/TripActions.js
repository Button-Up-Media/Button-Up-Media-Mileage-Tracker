"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, toast } from "@/client/api";
import Icon from "./Icon";

// Under a trip: log the same route again, or take it back while it's unpaid.
export default function TripActions({ id, canDelete, back = "/trips" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!confirm("Delete this trip? It comes off your next check.")) return;
    setBusy(true);
    try {
      await api(`/api/trips/${id}`, {}, "DELETE");
      toast("Trip deleted");
      router.replace(back);
      router.refresh();
    } catch (e) {
      toast(e.message, { bad: true });
      setBusy(false);
    }
  }
  return (
    <div className="btns" style={{ marginTop: 22 }}>
      <Link className="btn" href={`/log?from=${id}`}><Icon name="loop" /> Log this route again</Link>
      {canDelete && <button className={"btn danger" + (busy ? " busy" : "")} type="button" onClick={remove}><Icon name="trash" /> Delete</button>}
    </div>
  );
}
