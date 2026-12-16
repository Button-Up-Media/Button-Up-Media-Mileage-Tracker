// Shown instantly while a page's numbers load, so a tap always answers right away.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skel" style={{ height: 56, width: "70%", borderRadius: 14, margin: "8px 0 22px" }} />
      <div className="skel" style={{ height: 170, borderRadius: 28 }} />
      <div className="skel" style={{ height: 66 }} />
      <div className="skel" style={{ height: 66 }} />
      <div className="skel" style={{ height: 66 }} />
    </div>
  );
}
