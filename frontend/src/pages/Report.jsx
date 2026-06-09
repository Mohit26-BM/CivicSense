import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { classifyImage, submitReport } from "../services/api";
import { useGeolocation } from "../hooks/useGeolocation";
import { useToast } from "../context/ToastContext";

const CATEGORY_LABELS = {
  pothole: "Pothole",
  waste_dumping: "Waste Dumping",
  broken_infrastructure: "Broken Infrastructure",
  waterlogging: "Waterlogging",
  road_infrastructure: "Road Infrastructure",
  other: "Other",
};

const CATEGORY_COLORS = {
  pothole: "bg-red-50 border-red-200 text-red-700",
  waste_dumping: "bg-orange-50 border-orange-200 text-orange-700",
  broken_infrastructure: "bg-purple-50 border-purple-200 text-purple-700",
  waterlogging: "bg-blue-50 border-blue-200 text-blue-700",
  road_infrastructure: "bg-yellow-50 border-yellow-200 text-yellow-700",
  other: "bg-gray-50 border-gray-200 text-gray-700",
};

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
  const toast = useToast();

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setClassification(null);
    setPreview(URL.createObjectURL(file));
    setClassifying(true);
    const fd = new FormData();
    fd.append("image", file);
    try {
      const res = await classifyImage(fd);
      setClassification(res.data);
      toast(`Detected: ${CATEGORY_LABELS[res.data.category] ?? res.data.category}`, "info");
    } catch {
      toast("Could not classify image", "error");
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
    try {
      await submitReport(fd);
      toast("Report submitted — +10 points!", "success");
      setSubmitted(true);
      setTimeout(() => navigate("/"), 1500);
    } catch {
      toast("Failed to submit report. Try again.", "error");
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
          <div className={`rounded-xl border px-4 py-3 ${CATEGORY_COLORS[classification.category] ?? "bg-gray-50 border-gray-200 text-gray-700"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide opacity-60">Detected Issue</p>
                <p className="font-bold text-base mt-0.5">
                  {CATEGORY_LABELS[classification.category] ?? classification.category}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs opacity-60">Confidence</p>
                <p className="font-bold text-lg">{(classification.confidence * 100).toFixed(0)}%</p>
              </div>
            </div>
          </div>
        )}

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
          <p className="text-xs text-primary-700 font-medium">Submitting this report earns you 10 points</p>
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
