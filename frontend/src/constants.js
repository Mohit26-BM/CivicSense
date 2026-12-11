// Categories the model predicts, with the label and map colour for each.
export const CATEGORIES = {
  pothole: { label: "Pothole", color: "#ef4444" },
  waste_dumping: { label: "Waste dumping", color: "#f97316" },
  broken_infrastructure: { label: "Broken infrastructure", color: "#8b5cf6" },
  waterlogging: { label: "Waterlogging", color: "#3b82f6" },
  road_infrastructure: { label: "Road infrastructure", color: "#eab308" },
  other: { label: "Other (not a civic issue)", color: "#6b7280" },
};

// Below this the app asks the user to check the category (matches the backend).
export const CONFIDENT = 0.6;

export const label = (category) => CATEGORIES[category]?.label ?? category;
export const color = (category) => CATEGORIES[category]?.color ?? CATEGORIES.other.color;

// A readable message from a failed request.
export const errorMessage = (err, fallback) => {
  const detail = err.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]) {
    return `${detail[0].loc?.at(-1)}: ${detail[0].msg}`;
  }
  return fallback;
};
