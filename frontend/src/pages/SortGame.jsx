import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { answer, currentItem, newGame, BINS, ROUND } from "../ar/sorting";
import { arSupported, startAr } from "../ar/arScene";
import { useCameraStream } from "../hooks/useCameraStream";

export default function SortGame() {
  const [canAr, setCanAr] = useState(null);
  const [mode, setMode] = useState("start"); // start | ar | camera
  const [surface, setSurface] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [game, setGame] = useState(newGame);
  const [message, setMessage] = useState("");
  const overlayRef = useRef(null);
  const sceneRef = useRef(null);
  const busy = useRef(false);
  const { videoRef, failed } = useCameraStream(mode === "camera");

  const item = currentItem(game);
  const playing = mode === "camera" || (mode === "ar" && placed);

  useEffect(() => {
    arSupported().then(setCanAr);
    return () => sceneRef.current?.end().catch(() => {});
  }, []);

  useEffect(() => {
    if (mode === "ar" && placed) sceneRef.current?.showItem(item);
  }, [mode, placed, item]);

  const choose = (bin) => {
    if (busy.current || !item) return;
    const apply = () => {
      busy.current = false;
      setGame((g) => answer(g, bin));
    };
    if (mode === "ar") {
      busy.current = true;
      sceneRef.current.dropInto(bin, apply);
    } else {
      apply();
    }
  };
  // The AR scene is created once but must always call the latest `choose`.
  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  const beginAr = async () => {
    setMessage("");
    try {
      sceneRef.current = await startAr({
        overlay: overlayRef.current,
        onSurface: setSurface,
        onPlaced: () => setPlaced(true),
        onBin: (bin) => chooseRef.current(bin),
        onEnd: () => {
          sceneRef.current = null;
          busy.current = false;
          setMode("start");
          setPlaced(false);
          setSurface(false);
        },
      });
      setMode("ar");
    } catch {
      setMessage("AR could not start. You can still play with the camera.");
      setCanAr(false);
    }
  };

  const again = () => setGame(newGame());

  return (
    <div
      ref={overlayRef}
      className={`min-h-screen flex flex-col ${mode === "start" ? "bg-gray-50" : "text-white"} ${mode === "camera" ? "bg-gray-900" : ""}`}
    >
      {mode === "camera" && (
        <video ref={videoRef} autoPlay playsInline muted className="fixed inset-0 w-full h-full object-cover" />
      )}

      <div className="relative flex items-center justify-between px-4 py-3 bg-black/60 text-white">
        {mode === "ar" ? (
          <button type="button" className="text-sm font-medium" onClick={() => sceneRef.current?.end()}>
            Leave AR
          </button>
        ) : (
          <Link to="/learn" className="text-sm font-medium">Back</Link>
        )}
        <p className="text-sm font-bold">Sort the waste</p>
        <p className="text-sm tabular-nums">{playing ? `${game.score} / ${game.index}` : ""}</p>
      </div>

      {mode === "start" && (
        <div className="relative p-6 space-y-4 text-gray-700">
          <p className="text-sm">
            Put {ROUND} items into the right bin: wet, dry or hazardous. Play standing still, away from traffic.
          </p>
          {canAr && (
            <button type="button" className="btn-primary" onClick={beginAr}>
              Play in AR
            </button>
          )}
          <button type="button" className="btn-primary" onClick={() => setMode("camera")}>
            {canAr ? "Play without AR" : "Play with the camera"}
          </button>
          {canAr === false && <p className="text-xs text-gray-500">This phone or browser does not offer AR.</p>}
          {message && <p className="text-xs text-red-600">{message}</p>}
        </div>
      )}

      {mode === "ar" && !placed && (
        <div className="relative mt-auto p-4 space-y-3 bg-black/60">
          <p className="text-sm text-center">
            {surface ? "Floor found. Place the bins here." : "Point at the floor and move the phone slowly."}
          </p>
          <button type="button" className="btn-primary" disabled={!surface} onClick={() => sceneRef.current?.place()}>
            Place bins
          </button>
        </div>
      )}

      {playing && (
        <div className="relative mt-auto p-4 space-y-3 bg-black/70 text-white">
          {failed && <p className="text-xs text-yellow-300">Camera unavailable. The game still works.</p>}
          {game.last && (
            <p role="status" className={`text-sm text-center ${game.last.correct ? "text-green-300" : "text-red-300"}`}>
              {game.last.correct ? "Correct. " : "Not quite. "}
              {game.last.item.name} goes in the {BINS[game.last.item.bin].label.toLowerCase()} bin
              ({BINS[game.last.item.bin].hint}).
            </p>
          )}
          {item ? (
            <>
              <p className="text-center text-lg font-bold">
                {item.icon} {item.name}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(BINS).map(([key, bin]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => choose(key)}
                    style={{ backgroundColor: bin.color }}
                    className="rounded-lg py-4 text-sm font-bold text-white"
                  >
                    {bin.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center space-y-3">
              <p className="text-lg font-bold">You sorted {game.score} of {ROUND} correctly.</p>
              <button type="button" className="btn-primary" onClick={again}>Play again</button>
            </div>
          )}
          <p className="text-[11px] text-center text-gray-300">Bin colours differ between cities. Check yours.</p>
        </div>
      )}
    </div>
  );
}
