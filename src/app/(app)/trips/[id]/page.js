import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { tripById } from "@/lib/trips";
import { clientColors } from "@/lib/clients";
import { routeTitle } from "@/lib/format";
import TripView from "@/components/TripView";
import TripActions from "@/components/TripActions";
import BackLink from "@/components/BackLink";

export const metadata = { title: "Trip · Mileage" };

export default async function Trip({ params }) {
  const u = await requireUser();
  const { id } = await params;
  const t = await tripById(id);
  if (!t || (t.user_id !== u.id && u.role !== "admin")) notFound();
  const colors = await clientColors();
  return (
    <div className="page">
      <BackLink href="/trips" />
      <div className="head"><h1 className="md">{routeTitle(t.stops)}</h1></div>
      <TripView t={t} colors={colors}>
        {t.user_id === u.id && <TripActions id={t.id} canDelete={t.status !== "paid"} />}
      </TripView>
    </div>
  );
}
