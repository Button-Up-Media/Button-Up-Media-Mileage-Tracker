import Link from "next/link";
import AuthShell from "@/components/AuthShell";

export default function NotFound() {
  return (
    <AuthShell>
      <h1 className="md">Nothing here.</h1>
      <p className="sub" style={{ margin: "-8px 0 22px" }}>That page or trip doesn't exist (anymore).</p>
      <Link className="btn block" href="/">Back to Mileage</Link>
    </AuthShell>
  );
}
