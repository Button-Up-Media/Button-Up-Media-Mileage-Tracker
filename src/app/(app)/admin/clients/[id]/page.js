import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { getClient } from "@/lib/clients";
import { ClientForm } from "@/components/AdminActions";
import BackLink from "@/components/BackLink";

export const metadata = { title: "Client · Mileage" };

export default async function EditClient({ params }) {
  await requireUser({ admin: true });
  const { id } = await params;
  const c = await getClient(id);
  if (!c) notFound();
  return (
    <div className="page">
      <BackLink href="/admin/clients" />
      <div className="head"><h1 className="md">{c.name}</h1>{!c.active && <p className="sub">Archived: hidden from the trip form</p>}</div>
      <ClientForm client={{ id: c.id, name: c.name, color: c.color, logo: c.logo, notes: c.notes, active: c.active, locations: c.locations.map((l) => ({ id: l.id, label: l.label, address: l.address })) }} />
    </div>
  );
}
