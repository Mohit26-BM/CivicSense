// One look for every wait in the app.
import { useEffect, useState } from "react";
import { t } from "../../i18n";

// Don't flash a loader for something that arrives almost at once.
function useDelayed(ms = 150) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return show;
}

// For a whole screen or panel: a pin travelling along a road.
export default function Loading({ text = t("Loading"), className = "py-20" }) {
  if (!useDelayed()) return null;
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-4 ${className}`}>
      <div className="road-loader" aria-hidden="true">
        <span className="road-pin" />
      </div>
      <p className="font-display uppercase tracking-[0.2em] text-sm font-bold text-ink/70">{text}</p>
    </div>
  );
}

export const Spinner = ({ className = "w-5 h-5" }) => (
  <span
    aria-hidden="true"
    className={`inline-block rounded-full border-[3px] border-current border-r-transparent animate-spin ${className}`}
  />
);

const Bar = ({ className }) => <div className={`shimmer rounded ${className}`} />;

// Placeholder cards in the shape of the list that is coming.
export function SkeletonList({ rows = 3, picture = false }) {
  if (!useDelayed()) return null;
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="rounded-lg border-2 border-ink/15 bg-white px-4 py-3 flex items-center gap-3">
          <Bar className={picture ? "w-16 h-16 shrink-0" : "w-9 h-9 !rounded-full shrink-0"} />
          <div className="flex-1 space-y-2">
            <Bar className="h-3 w-1/2" />
            <Bar className="h-2.5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}
