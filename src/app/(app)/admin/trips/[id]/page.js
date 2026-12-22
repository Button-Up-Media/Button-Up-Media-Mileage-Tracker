import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { tripById } from "@/lib/trips";
import { clientColors } from "@/lib/clients";
import { routeTitle } from "@/lib/format";
import TripView from "@/components/TripView";
import { TripEditor } from "@/components/AdminActions";
import BackLink from "@/components/BackLink";

export const metadata = { title: "Trip · Mileage" };

export default async function AdminTrip({ params }) {
  await requireUser({ admin: true });
  const { id } = await params;
  const t = await tripById(id);
  if (!t) notFound();
  const colors = await clientColors();
  const plain = { id: t.id, miles: t.miles, trip_date: t.trip_date, edit_note: t.edit_note, status: t.status, rate: t.rate };
  return (
    <div className="page">
      <BackLink href="/admin/trips" />
      <div className="head"><h1 className="md">{routeTitle(t.stops)}</h1></div>
      <TripView t={t} colors={colors} who>
        <TripEditor t={plain} />
      </TripView>
    </div>
  );
}
