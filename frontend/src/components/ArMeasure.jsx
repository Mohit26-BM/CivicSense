import { useEffect, useRef, useState } from "react";
import { arSupported } from "../ar/arScene";
import { startMeasure } from "../ar/arMeasure";
import { useToast } from "../context/ToastContext";
import { sizeText } from "../constants";
import { t } from "../i18n";

const EMPTY = { points: 0, length: null, width: null };

// "Measure it" button on the report screen. Hidden on phones without AR.
export default function ArMeasure({ size, onSize }) {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const [surface, setSurface] = useState(false);
  const [reading, setReading] = useState(EMPTY);
  const overlayRef = useRef(null);
  const sessionRef = useRef(null);
  const latest = useRef(EMPTY);
  const toast = useToast();

  useEffect(() => {
    arSupported().then(setSupported);
    return () => sessionRef.current?.end().catch(() => {});
  }, []);

  const begin = async () => {
    latest.current = EMPTY;
    setReading(EMPTY);
    setSurface(false);
    try {
      sessionRef.current = await startMeasure({
        overlay: overlayRef.current,
        onSurface: setSurface,
        onMeasure: (next) => {
          latest.current = next;
          setReading(next);
        },
        onEnd: () => {
          sessionRef.current = null;
          setActive(false);
          // Keep whatever was measured, however AR was closed.
          const { length, width } = latest.current;
          if (length) onSize({ length_cm: length, width_cm: width });
        },
      });
      setActive(true);
    } catch {
      toast(t("AR could not start"), "error");
    }
  };

  if (!supported) return null;

  const hint =
    reading.points === 0 ? t("Aim at one end and tap Add point.")
    : reading.points === 1 ? t("Aim at the other end and tap Add point.")
    : reading.points < 4 ? t("For the width, add two more points, or tap Done.")
    : t("Measured. Tap Done.");

  return (
    <>
      <div className="card px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-display uppercase tracking-wider text-sm font-bold">{t("Size")}</p>
          <p className="text-sm text-gray-600">{size ? sizeText(size) : t("Not measured (optional)")}</p>
        </div>
        <div className="flex gap-3 items-center">
          {size && (
            <button type="button" onClick={() => onSize(null)} className="text-sm underline text-gray-600">
              {t("Remove")}
            </button>
          )}
          <button type="button" onClick={begin} className="border-2 border-ink rounded-md px-3 py-2 font-display uppercase font-bold bg-white shadow-sign-sm">
            {size ? t("Measure again") : t("Measure with AR")}
          </button>
        </div>
      </div>

      {/* Stays in the page so AR can attach to it; only visible during a session. */}
      <div ref={overlayRef} className={active ? "fixed inset-0 z-[100] flex flex-col justify-between text-white" : "hidden"}>
        <div className="bg-black/70 px-4 py-3 flex justify-between items-center">
          <p className="text-lg font-bold">
            {reading.length ? sizeText({ length_cm: reading.length, width_cm: reading.width }) : t("Measure the problem")}
          </p>
          <button type="button" className="text-sm underline" onClick={() => sessionRef.current?.clear()}>
            {t("Start over")}
          </button>
        </div>
        <div className="bg-black/70 p-4 space-y-3">
          <p className="text-sm text-center">{surface ? hint : t("Move the phone slowly until the ring appears.")}</p>
          <button type="button" className="btn-primary" disabled={!surface || reading.points >= 4} onClick={() => sessionRef.current?.addPoint()}>
            {t("Add point")}
          </button>
          <button type="button" className="w-full text-sm font-semibold underline" onClick={() => sessionRef.current?.end()}>
            {t("Done")}
          </button>
          <p className="text-[11px] text-center text-gray-300">{t("Sizes are estimates. Do not step into traffic to measure.")}</p>
        </div>
      </div>
    </>
  );
}
