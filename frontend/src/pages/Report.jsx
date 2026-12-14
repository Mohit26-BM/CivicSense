import { lazy, Suspense, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/common/PageHeader";
import { Spinner } from "../components/common/Loading";
import NearbyReports from "../components/NearbyReports";
import { classifyImage, submitReport } from "../services/api";
import { useGeolocation } from "../hooks/useGeolocation";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { CATEGORIES, CONFIDENT, errorMessage, label } from "../constants";
import { t } from "../i18n";
import { save } from "../utils/outbox";
import { reportForm } from "../components/common/Outbox";

// Brings in the 3D library, so it loads only when a photo has been chosen.
const ArMeasure = lazy(() => import("../components/ArMeasure"));

const heading = "font-display uppercase tracking-wider text-sm font-bold";

function Step({ number, title, done, children }) {
  return (
    <section className="space-y-3">
      <h2 className="section-title">
        <span
          aria-hidden="true"
          className={`w-8 h-8 rounded-full border-2 border-ink flex items-center justify-center text-lg ${done ? "bg-signal" : "bg-white"}`}
        >
          {done ? "✓" : number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function Report() {
  const navigate = useNavigate();
  const { location, error: locationError } = useGeolocation();
  const fileInputRef = useRef(null);
  const request = useRef(0);

  const [preview, setPreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [classification, setClassification] = useState(null);
  const [classifying, setClassifying] = useState(false);
  const [category, setCategory] = useState("");
  const [size, setSize] = useState(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const [savedForLater, setSavedForLater] = useState(false);

  const classify = async (file) => {
    // A newer photo makes an older answer worthless.
    const mine = ++request.current;
    setClassification(null);
    setCategory("");
    setClassifying(true);
    const fd = new FormData();
    fd.append("image", file);
    try {
      const { data } = await classifyImage(fd);
      if (mine !== request.current) return;
      setClassification(data);
      // Say nothing the model is not sure of.
      if (data.confidence >= CONFIDENT) setCategory(data.category);
    } catch (err) {
      if (mine !== request.current) return;
      setClassification({ failed: err.response ? errorMessage(err, "The photo could not be checked.") : t("No signal, so the photo cannot be checked now. Choose what it shows and we will send it later.") });
    } finally {
      if (mine === request.current) setClassifying(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setSize(null);
    classify(file);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    const fields = {
      latitude: location.lat,
      longitude: location.lng,
      description,
      category,
      length_cm: size?.length_cm,
      width_cm: size?.width_cm,
    };
    const keep = async () => {
      try {
        await save(user.id, imageFile, fields);
        setSavedForLater(true);
        setSubmitted(true);
        setTimeout(() => navigate("/"), 2500);
      } catch {
        toast(t("Could not save the report on this phone."), "error");
        setSubmitting(false);
      }
    };
    if (!navigator.onLine) return keep();
    try {
      const { data } = await submitReport(reportForm(imageFile, fields));
      toast(
        data.points_awarded
          ? t("Report submitted: +{n} points", { n: data.points_awarded })
          : t("Report submitted. Points follow once it is checked."),
        "success"
      );
      refreshUser().catch(() => {});
      setSubmitted(true);
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      if (!err.response) return keep(); // the signal dropped
      toast(errorMessage(err, "Failed to submit report. Try again."), "error");
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div role="status" className="flex flex-col items-center justify-center h-screen gap-4 px-6 pb-24 text-center">
        <div className="hexagon bg-signal w-24 h-20 flex items-center justify-center text-4xl font-bold">✓</div>
        <p className="font-display uppercase text-2xl font-extrabold">{savedForLater ? t("Saved on your phone") : t("Report submitted")}</p>
        <p className="text-sm text-gray-600">{savedForLater ? t("It will be sent when you have a signal and open the app.") : t("Thank you. It will be reviewed.")}</p>
      </div>
    );
  }

  const sure = classification && classification.confidence >= CONFIDENT;
  const missing = !imageFile
    ? t("Start with a photo.")
    : classifying
      ? t("Checking your photo...")
      : !category
        ? t("Choose what the photo shows.")
        : !location
          ? t("Waiting for your location.")
          : null;

  return (
    <div className="pb-24">
      <PageHeader title={t("Report an issue")} subtitle={t("Three steps. Under a minute.")} />

      <div className="p-4 space-y-6">
        <Step number={1} title={t("Photo")} done={Boolean(imageFile)}>
          <button
            type="button"
            onClick={() => fileInputRef.current.click()}
            className="relative w-full border-4 border-dashed border-ink/40 rounded-lg h-56 flex flex-col items-center justify-center overflow-hidden bg-white hover:bg-signal/10 transition"
          >
            {preview ? (
              <>
                <img src={preview} alt={t("Your photo")} className="w-full h-full object-cover" />
                {classifying ? (
                  <span role="status" className="absolute inset-0 bg-ink/40">
                    <span className="scan-line" aria-hidden="true" />
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink text-white px-3 py-1.5 font-display uppercase tracking-wider text-sm font-bold">
                      {t("Analysing photo")}
                    </span>
                  </span>
                ) : (
                  <span className="absolute bottom-2 right-2 rounded-md bg-white border-2 border-ink px-3 py-1 font-display uppercase text-sm font-bold">
                    {t("Retake")}
                  </span>
                )}
              </>
            ) : (
              <span className="flex flex-col items-center gap-2 text-gray-500">
                <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span className="text-base font-semibold">{t("Tap to take a photo")}</span>
                <span className="text-xs">{t("Get close, in good light")}</span>
              </span>
            )}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageChange} />
        </Step>

        {classification && !classifying && (
          <Step number={2} title={t("What is it?")} done={Boolean(category)}>
            <div className="card px-4 py-3 space-y-2">
              {sure ? (
                <p className="flex justify-between text-sm">
                  <span className={heading}>{t("Looks like")}</span>
                  <span className="text-gray-500">{t("Confidence {n}%", { n: (classification.confidence * 100).toFixed(0) })}</span>
                </p>
              ) : (
                <div role="status">
                  <p className={`${heading} text-yellow-800`}>
                    {classification.failed ? t("Could not check the photo") : t("I can't identify an issue here")}
                  </p>
                  <p className="text-xs text-gray-600">
                    {classification.failed ?? t("Try a closer, well-lit photo. If there is a problem in it, choose what it is.")}
                  </p>
                  {classification.failed && (
                    <button type="button" onClick={() => classify(imageFile)} className="text-sm font-semibold underline mt-1">
                      {t("Try again")}
                    </button>
                  )}
                </div>
              )}
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("Issue category")}>
                {!category && <option value="">{t("Choose...")}</option>}
                {Object.keys(CATEGORIES).map((key) => (
                  <option key={key} value={key}>{label(key)}</option>
                ))}
              </select>
            </div>
            <Suspense fallback={null}>
              <ArMeasure size={size} onSize={setSize} />
            </Suspense>
          </Step>
        )}

        {imageFile && !classifying && category && (
          <Step number={3} title={t("Send")}>
            <NearbyReports location={location} category={category} />

            <label className="block">
              <span className={`${heading} block mb-1`}>
                {t("Description")} <span className="text-gray-400">{t("(optional)")}</span>
              </span>
              <textarea
                className="input resize-none"
                rows={3}
                maxLength={1000}
                placeholder={t("What should people know?")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <p className={`card px-4 py-3 text-sm ${locationError ? "text-red-700" : "text-gray-600"}`}>
              {location
                ? `📍 ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
                : locationError
                  ? t("Location is blocked. Allow it for this site, then reopen this screen.")
                  : t("📍 Finding your location...")}
            </p>
          </Step>
        )}

        <div className="space-y-2">
          <button type="button" onClick={handleSubmit} disabled={Boolean(missing) || submitting} className="btn-primary">
            {submitting ? (
              <span className="inline-flex items-center gap-3">
                <Spinner /> {t("Sending your report")}
              </span>
            ) : t("Submit Report")}
          </button>
          <p className="text-xs text-center text-gray-500">{missing ?? t("A clear photo of a real issue earns 10 points.")}</p>
        </div>
      </div>
    </div>
  );
}
