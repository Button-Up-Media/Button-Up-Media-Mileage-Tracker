import Mark from "./Mark";

// The opening screen on a cold start: the mark, the name, one sweep of the bar, then it fades by itself (CSS only).
export default function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <div>
        <Mark />
        <b>Mileage</b>
        <span>Button Up Media</span>
        <i />
      </div>
    </div>
  );
}
