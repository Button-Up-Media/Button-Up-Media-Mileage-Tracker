import { requireUser } from "@/lib/session";
import { ClientForm } from "@/components/AdminActions";
import BackLink from "@/components/BackLink";

export const metadata = { title: "New client · Mileage" };

export default async function NewClient() {
  await requireUser({ admin: true });
  return (
    <div className="page">
      <BackLink href="/admin/clients" />
      <div className="head"><h1 className="md">New client</h1></div>
      <ClientForm />
    </div>
  );
}
