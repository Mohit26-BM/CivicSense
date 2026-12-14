import { useData } from "../../hooks/useData";
import LoadError from "../../components/common/LoadError";
import { useCallback, useState } from "react";
import api, { resolveReport } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import { CONFIDENT, errorMessage, sizeText } from "../../constants";

const STATUS_STYLES = {
  pending:      "bg-yellow-50 text-yellow-700 border-yellow-200",
  acknowledged: "bg-blue-50 text-blue-700 border-blue-200",
  resolved:     "bg-green-50 text-green-700 border-green-200",
};

const CATEGORIES = ["pothole", "waste_dumping", "broken_infrastructure", "waterlogging", "road_infrastructure", "other"];
const STATUSES = ["pending", "acknowledged", "resolved"];
const PRIORITY_STYLES = {
  high:   "bg-red-50 text-red-700 border-red-200",
  medium: "bg-orange-50 text-orange-700 border-orange-200",
  low:    "bg-gray-50 text-gray-600 border-gray-200",
};
const loadDepartments = () => api.get("/admin/departments");

export default function Reports() {
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [sort, setSort] = useState("priority");
  const { data: departments } = useData(loadDepartments);
  const [search, setSearch] = useState("");
  const [updating, setUpdating] = useState(null);
  const toast = useToast();

  const load = useCallback(() => {
    const params = { sort };
    if (departmentFilter) params.department = departmentFilter;
    if (statusFilter) params.status = statusFilter;
    if (categoryFilter) params.category = categoryFilter;
    return api.get("/admin/reports", { params });
  }, [statusFilter, categoryFilter, departmentFilter, sort]);
  const { data, error, loading, reload, setData: setReports } = useData(load);
  const reports = data ?? [];

  const apply = (id, changes) =>
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));

  const updateStatus = async (id, status) => {
    setUpdating(id);
    try {
      await api.patch(`/admin/reports/${id}/status`, { status });
      apply(id, status === "resolved" ? { status, priority: null, priority_reasons: [] } : { status, resolved_image_url: null });
      if (status !== "resolved") reload();
    } catch (err) {
      toast(errorMessage(err, "Could not update the status"), "error");
    } finally {
      setUpdating(null);
    }
  };

  const addAfterPhoto = async (id, file) => {
    if (!file) return;
    const note = window.prompt("Note for the reporter (optional)", "") ?? "";
    const fd = new FormData();
    fd.append("image", file);
    if (note) fd.append("note", note.slice(0, 500));
    setUpdating(id);
    try {
      const { data } = await resolveReport(id, fd);
      apply(id, { status: data.status, resolved_image_url: data.resolved_image_url, priority: null, priority_reasons: [] });
      toast("Marked as fixed", "success");
    } catch (err) {
      toast(errorMessage(err, "Could not upload the photo"), "error");
    } finally {
      setUpdating(null);
    }
  };

  const filtered = reports.filter((r) =>
    !search ||
    r.username?.toLowerCase().includes(search.toLowerCase()) ||
    r.city?.toLowerCase().includes(search.toLowerCase()) ||
    String(r.id).includes(search)
  );

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-sm text-gray-500 mt-1">{filtered.length} reports shown</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search by user, city, or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
        </select>
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          aria-label="Department"
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Departments</option>
          {(departments ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Order"
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="priority">Most urgent first</option>
          <option value="newest">Newest first</option>
        </select>
      </div>

      {error && <LoadError error={error} what="reports" onRetry={reload} className="" />}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">ID</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Priority</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Department</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Image</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confidence</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">User</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">City</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confirmed</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                <th className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(12)].map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-3 rounded shimmer" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-12 text-center text-sm text-gray-400">No reports found</td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 text-gray-400 text-xs">#{r.id}</td>
                    <td className="px-4 py-3">
                      {r.priority ? (
                        <span title={r.priority_reasons?.join("\n")} className={`text-xs px-2 py-1 rounded border font-medium capitalize ${PRIORITY_STYLES[r.priority]}`}>
                          {r.priority}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{r.department}</td>
                    <td className="px-4 py-3">
                      <img src={r.image_url} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800 capitalize">
                      {r.category.replace(/_/g, " ")}
                      {r.length_cm && <span className="block text-xs text-gray-500 normal-case">{sizeText(r)}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${r.confidence < CONFIDENT ? "text-red-500" : "text-gray-700"}`}>
                        {r.confidence ? `${(r.confidence * 100).toFixed(1)}%` : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{r.username}</td>
                    <td className="px-4 py-3 text-gray-500">{r.city ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-600">{r.confirmations}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded border font-medium ${STATUS_STYLES[r.status] ?? ""}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status}
                        disabled={updating === r.id}
                        onChange={(e) => updateStatus(r.id, e.target.value)}
                        className="text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500 disabled:opacity-50"
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      {r.resolved_image_url ? (
                        <a href={r.resolved_image_url} target="_blank" rel="noreferrer" className="block mt-1 text-xs text-primary-700 font-medium">
                          View after photo
                        </a>
                      ) : (
                        <label className="block mt-1 text-xs text-primary-700 font-medium cursor-pointer">
                          Add after photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={updating === r.id}
                            onChange={(e) => {
                              addAfterPhoto(r.id, e.target.files[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
