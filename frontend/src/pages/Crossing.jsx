import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { currentScene, decide, newGame, next, ROUNDS } from "../ar/crossing";
import { createRoad, startCrossingAr, startView } from "../ar/crossingScene";
import { arSupported } from "../ar/arScene";
import { t } from "../i18n";

export default function Crossing() {
  const [canAr, setCanAr] = useState(null);
  const [mode, setMode] = useState("start"); // start | ar | screen
  const [surface, setSurface] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [game, setGame] = useState(newGame);
  const [failed, setFailed] = useState(false);
  const overlayRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionRef = useRef(null);
  const roadRef = useRef(null);

  const scene = currentScene(game);
  const playing = mode === "screen" || (mode === "ar" && placed);
  if (!roadRef.current) roadRef.current = createRoad();

  useEffect(() => {
    arSupported().then(setCanAr);
    return () => sessionRef.current?.end().catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== "screen") return;
    try {
      return startView(canvasRef.current, roadRef.current);
    } catch {
      setFailed(true); // no 3D on this phone: the words still tell the scene
    }
  }, [mode]);

  useEffect(() => {
    roadRef.current.show(scene);
  }, [scene, playing]);

  const choose = (cross) => {
    setGame((g) => decide(g, cross));
    if (cross && scene?.cross) roadRef.current.walk();
  };

  const beginAr = async () => {
    try {
      sessionRef.current = await startCrossingAr({
        overlay: overlayRef.current,
        road: roadRef.current,
        onSurface: setSurface,
        onPlaced: () => setPlaced(true),
        onEnd: () => {
          sessionRef.current = null;
          setMode("start");
          setPlaced(false);
          setSurface(false);
        },
      });
      setMode("ar");
    } catch {
      setCanAr(false);
    }
  };

  // What the picture shows, in words, for anyone who cannot see it clearly.
  const describe = (s) =>
    [
      t(s.signal === "walk" ? "Signal for you: green." : s.signal === "stop" ? "Signal for you: red." : "Zebra crossing, no signal."),
      s.cars.length === 0
        ? t("No vehicles in sight.")
        : s.cars
            .map((c) =>
              t(c.lane === "near" ? "{v} in the near lane, from your right, {s}." : "{v} in the far lane, from your left, {s}.", {
                v: t(c.bike ? "A two-wheeler" : c.ambulance ? "An ambulance with its siren on" : "A car"),
                s: t(c.stops ? "stopping" : "still moving"),
              })
            )
            .join(" "),
    ].join(" ");

  return (
    <div ref={overlayRef} className={`min-h-screen flex flex-col ${mode === "ar" ? "text-white" : mode === "screen" ? "bg-sky-100" : "bg-gray-50"}`}>
      <div className="relative flex items-center justify-between px-4 py-3 bg-black/70 text-white">
        {mode === "ar" ? (
          <button type="button" className="text-sm font-medium" onClick={() => sessionRef.current?.end()}>{t("Leave AR")}</button>
        ) : (
          <Link to="/learn" className="text-sm font-medium">{t("Back")}</Link>
        )}
        <p className="text-sm font-bold">{t("Cross the road")}</p>
        <p className="text-sm tabular-nums">{playing ? `${game.score} / ${game.index + (game.answer ? 1 : 0)}` : ""}</p>
      </div>

      {mode === "start" && (
        <div className="p-6 space-y-4 text-gray-700">
          <p className="text-sm">{t("Eight moments at a crossing. Decide each time: cross or wait. Play standing still, away from real traffic.")}</p>
          {canAr && <button type="button" className="btn-primary" onClick={beginAr}>{t("Play in AR")}</button>}
          <button type="button" className="btn-primary" onClick={() => setMode("screen")}>{canAr ? t("Play without AR") : t("Play")}</button>
          {canAr === false && <p className="text-xs text-gray-500">{t("This phone or browser does not offer AR.")}</p>}
        </div>
      )}

      {mode === "screen" && !failed && (
        <div className="relative flex-1 min-h-[14rem]">
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />
        </div>
      )}

      {mode === "ar" && !placed && (
        <div className="mt-auto p-4 space-y-3 bg-black/60">
          <p className="text-sm text-center">{surface ? t("Floor found. Place the road here.") : t("Point at the floor and move the phone slowly.")}</p>
          <button type="button" className="btn-primary" disabled={!surface} onClick={() => sessionRef.current?.place()}>{t("Place the road")}</button>
        </div>
      )}

      {playing && (
        <div className="mt-auto p-4 space-y-3 bg-black/75 text-white">
          {scene ? (
            <>
              <p className="text-sm">{describe(scene)}</p>
              {game.answer ? (
                <>
                  <p role="status" className={`text-sm ${game.answer.correct ? "text-green-300" : "text-red-300"}`}>
                    <strong>{game.answer.correct ? t("Correct.") : t("Not quite.")}</strong> {t(scene.why)}
                  </p>
                  <button type="button" className="btn-primary" onClick={() => setGame(next)}>
                    {game.index + 1 < ROUNDS ? t("Next") : t("See your score")}
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => choose(false)} className="rounded-lg py-4 font-bold bg-red-600">{t("Wait")}</button>
                  <button type="button" onClick={() => choose(true)} className="rounded-lg py-4 font-bold bg-green-700">{t("Cross now")}</button>
                </div>
              )}
            </>
          ) : (
            <div className="text-center space-y-3">
              <p className="text-lg font-bold">{t("You judged {n} of {all} correctly.", { n: game.score, all: ROUNDS })}</p>
              <button type="button" className="btn-primary" onClick={() => setGame(newGame())}>{t("Play again")}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
