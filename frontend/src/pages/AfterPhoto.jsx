import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getReport, resolveReport } from "../services/api";
import { useCameraStream } from "../hooks/useCameraStream";
import { useGeolocation } from "../hooks/useGeolocation";
import { useToast } from "../context/ToastContext";
import { distanceMetres } from "../ar/geo";
import { errorMessage, label } from "../constants";

// Admins photograph a fix from the same spot, guided by a faint copy of the original.
export default function AfterPhoto() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [opacity, setOpacity] = useState(0.4);
  const [shot, setShot] = useState(null); // { blob, url }
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const { videoRef, failed } = useCameraStream(!shot);
  const { location } = useGeolocation();
  const toast = useToast();
  const navigate = useNavigate();
  const urlRef = useRef(null);

  useEffect(() => {
    getReport(id)
      .then((res) => setReport(res.data))
      .catch(() => toast("Could not load the report", "error"));
    return () => urlRef.current && URL.revokeObjectURL(urlRef.current);
  }, [id, toast]);

  const away =
    report && location ? distanceMetres(location.lat, location.lng, report.latitude, report.longitude) : null;

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        urlRef.current = URL.createObjectURL(blob);
        setShot({ blob, url: urlRef.current });
      },
      "image/jpeg",
      0.9
    );
  };

  const send = async () => {
    setSending(true);
    const fd = new FormData();
    fd.append("image", shot.blob, "after.jpg");
    if (note) fd.append("note", note);
    try {
      await resolveReport(id, fd);
      toast("Marked as fixed", "success");
      navigate("/");
    } catch (err) {
      toast(errorMessage(err, "Could not upload the photo"), "error");
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-ink text-white flex flex-col">
      <div className="px-4 py-3 flex justify-between items-center">
        <Link to="/" className="text-sm font-medium">Back</Link>
        <p className="font-display uppercase font-bold">{report ? `After: ${label(report.category)}` : "After photo"}</p>
        <span className="w-8" />
      </div>

      <div className="relative flex-1 overflow-hidden">
        {shot ? (
          <img src={shot.url} alt="The photo you took" className="w-full h-full object-cover" />
        ) : (
          <>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            {report && (
              <img
                src={report.image_url}
                alt="The original report, shown faintly as a guide"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                style={{ opacity }}
              />
            )}
          </>
        )}
        {failed && !shot && <p className="absolute top-2 inset-x-2 text-xs bg-yellow-700 p-2 rounded">Camera unavailable.</p>}
        {away !== null && away > 50 && (
          <p role="status" className="absolute bottom-2 inset-x-2 text-sm bg-red-700 p-2 rounded text-center">
            You are about {Math.round(away)} m from where this was reported.
          </p>
        )}
      </div>

      <div className="p-4 space-y-3">
        {shot ? (
          <>
            <input className="input text-ink" placeholder="Note for the reporter (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="button" className="btn-primary" onClick={send} disabled={sending}>
              {sending ? "Uploading..." : "Mark as fixed"}
            </button>
            <button type="button" className="w-full text-sm underline" onClick={() => setShot(null)}>Retake</button>
          </>
        ) : (
          <>
            <label className="flex items-center gap-3 text-sm">
              Guide
              <input type="range" min="0" max="0.8" step="0.05" value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="flex-1" />
            </label>
            <button type="button" className="btn-primary" onClick={capture}>Take photo</button>
            <p className="text-xs text-center text-white/60">Stand where the first photo was taken and line the two up.</p>
          </>
        )}
      </div>
    </div>
  );
}
