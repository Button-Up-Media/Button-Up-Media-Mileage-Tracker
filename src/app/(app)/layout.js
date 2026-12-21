import { requireUser } from "@/lib/session";
import Brand from "@/components/Brand";
import TabBar from "@/components/TabBar";
import Splash from "@/components/Splash";
import RefreshOnFocus from "@/components/RefreshOnFocus";

export const dynamic = "force-dynamic";

// Everything behind sign-in. The layout stays on screen between pages; only the page part swaps (and slides in).
export default async function AppLayout({ children }) {
  const u = await requireUser();
  return (
    <>
      <Splash />
      <div className="wrap">
        <Brand admin={u.role === "admin"} />
        {children}
      </div>
      <TabBar admin={u.role === "admin"} />
      <RefreshOnFocus />
    </>
  );
}
