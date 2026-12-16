import { requireUser } from "@/lib/session";
import { ClientForm } from "@/components/AdminActions";

export const metadata = { title: "New client · Mileage" };

export default async function NewClient() {
  await requireUser({ admin: true });
  return (
    <div className="page">
      <div className="head"><h1 className="md">New client</h1></div>
      <ClientForm />
    </div>
  );
}
