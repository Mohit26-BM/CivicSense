import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { classifyImage, submitReport } from "../services/api";
import NearbyReports from "../components/NearbyReports";
import { useGeolocation } from "../hooks/useGeolocation";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { CATEGORIES, CONFIDENT, errorMessage, label } from "../constants";

export default function Report() {
  const navigate = useNavigate();
  const { location } = useGeolocation();
  const fileInputRef = useRef(null);

  const [preview, setPreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [classification, setClassification] = useState(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [classifying, setClassifying] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [category, setCategory] = useState("");
  const toast = useToast();
  const { refreshUser } = useAuth();

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setClassification(null);
    setCategory("");
    setPreview(URL.createObjectURL(file));
    setClassifying(true);
    const fd = new FormData();
    fd.append("image", file);
    try {
      const res = await classifyImage(fd);
      setClassification(res.data);
      setCategory(res.data.category);
      toast(`Detected: ${label(res.data.category)}`, "info");
    } catch (err) {
      toast(errorMessage(err, "Could not classify image"), "error");
    } finally {
      setClassifying(false);
    }
  };

  const handleSubmit = async () => {
    if (!imageFile || !location) return;
    setSubmitting(true);
    const fd = new FormData();
    fd.append("image", imageFile);
    fd.append("latitude", location.lat);
    fd.append("longitude", location.lng);
    fd.append("description", description);
    if (category) fd.append("category", category);
    try {
      const { data } = await submitReport(fd);
      toast(
        data.points_awarded
          ? `Report submitted: +${data.points_awarded} points`
          : "Report submitted. Points follow once it is checked.",
        "success"
      );
      refreshUser().catch(() => {});
      setSubmitted(true);
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      toast(errorMessage(err, "Failed to submit report. Try again."), "error");
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 px-6 pb-24">
        <div className="w-16 h-16 bg-primary-50 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-lg font-bold text-gray-900">Report submitted</p>
        <p className="text-sm text-gray-500 text-center">Thank you. Your report has been recorded and will be reviewed.</p>
      </div>
    );
  }

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 py-4">
        <h2 className="text-base font-bold text-gray-900">Report an Issue</h2>
        <p className="text-xs text-gray-500 mt-0.5">Upload a photo — AI will classify it automatically</p>
      </div>

      <div className="p-4 space-y-4">
        {/* Image picker */}
        <div
          onClick={() => fileInputRef.current.click()}
          className="border-2 border-dashed border-gray-200 rounded-xl h-52 flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-gray-50 hover:bg-gray-100 transition"
        >
          {preview ? (
            <img src={preview} alt="preview" className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-gray-400">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="text-sm font-medium">Tap to take or upload a photo</p>
              <p className="text-xs">JPG, PNG supported</p>
            </div>
          )}
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageChange} />

        {/* Classification result */}
        {classifying && (
          <div className="card px-4 py-3 flex items-center gap-3">
            <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-gray-500">Analysing image...</p>
          </div>
        )}
        {classification && !classifying && (
          <div className="card px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Detected issue</p>
              <p className="text-xs text-gray-500">
                Confidence {(classification.confidence * 100).toFixed(0)}%
              </p>
            </div>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Issue category">
              {Object.keys(CATEGORIES).map((key) => (
                <option key={key} value={key}>{label(key)}</option>
              ))}
            </select>
            {classification.confidence < CONFIDENT && (
              <p className="text-xs text-yellow-700">The app is not sure. Please check the category.</p>
            )}
          </div>
        )}

        {classification && !classifying && <NearbyReports location={location} category={category} />}

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Description <span className="text-gray-400">(optional)</span></label>
          <textarea
            className="input resize-none"
            rows={3}
            placeholder="Describe the issue in detail..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Location */}
        <div className="card px-4 py-3 flex items-center gap-3">
          <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <p className="text-xs text-gray-500">
            {location
              ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
              : "Waiting for GPS location..."}
          </p>
        </div>

        {/* Points note */}
        <div className="bg-primary-50 rounded-lg px-4 py-2 flex items-center gap-2">
          <svg className="w-4 h-4 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-xs text-primary-700 font-medium">A clear photo of a real issue earns 10 points</p>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!imageFile || !location || submitting}
          className="btn-primary"
        >
          {submitting ? "Submitting..." : "Submit Report"}
        </button>
      </div>
    </div>
  );
}
