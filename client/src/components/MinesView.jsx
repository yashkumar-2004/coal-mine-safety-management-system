import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Edit,
  Filter,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  X,
} from "./Icons.jsx";
import {
  createMine,
  deactivateMine,
  getMineById,
  reactivateMine,
  updateMine,
} from "../lib/api.js";

const STATE_COORDINATE_PRESETS = {
  Maharashtra: {
    lat: 20.0500,
    lng: 79.2500,
    coalfield: "Wardha Valley Coalfield (WCL)",
    operator: "Western Coalfields Limited (WCL)",
  },
  Jharkhand: {
    lat: 23.7431,
    lng: 86.4172,
    coalfield: "Jharia Coalfield (BCCL)",
    operator: "Bharat Coking Coal Limited (BCCL)",
  },
  Chhattisgarh: {
    lat: 22.3595,
    lng: 82.5936,
    coalfield: "Korba Coalfield (SECL)",
    operator: "South Eastern Coalfields Limited (SECL)",
  },
  "Madhya Pradesh": {
    lat: 24.1167,
    lng: 82.6167,
    coalfield: "Singrauli Coalfield (NCL)",
    operator: "Northern Coalfields Limited (NCL)",
  },
  "West Bengal": {
    lat: 23.6167,
    lng: 87.0667,
    coalfield: "Raniganj Coalfield (ECL)",
    operator: "Eastern Coalfields Limited (ECL)",
  },
  Odisha: {
    lat: 20.9500,
    lng: 85.2167,
    coalfield: "Talcher Coalfield (MCL)",
    operator: "Mahanadi Coalfields Limited (MCL)",
  },
  Telangana: {
    lat: 17.5450,
    lng: 80.6170,
    coalfield: "Godavari Valley Coalfield (SCCL)",
    operator: "Singareni Collieries Company Limited (SCCL)",
  },
};

export function MinesView({
  mines,
  _allMines,
  onRefresh,
  currentRole,
  assignedMine,
  _assignedMineId,
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedMineDetail, setSelectedMineDetail] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Admin Lifecycle states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingMine, setEditingMine] = useState(null);
  const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState(false);
  const [deactivatingMine, setDeactivatingMine] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState(null);

  const isAdmin = currentRole === "ADMIN" || currentRole === "admin";
  const isMineManager = currentRole === "MINE_MANAGER" || currentRole === "mine_manager";
  const isMineInspector = currentRole === "MINE_INSPECTOR" || currentRole === "mine_inspector" || currentRole === "inspector";
  const isScopedUser = isMineManager || isMineInspector;

  // New Mine Form Data
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    type: "Opencast",
    coalfield: "",
    state: "Jharkhand",
    operator: "Coal India Limited (CIL)",
    capacity_mtpa: 5.0,
    area_sq_km: 12.0,
    status: "Active",
    safety_rating: "A",
    latitude: 23.7431,
    longitude: 86.4172,
    manager_name: "",
    contact_phone: "",
  });

  const filteredMines = mines.filter((mine) => {
    const matchesSearch =
      !search ||
      mine.name.toLowerCase().includes(search.toLowerCase()) ||
      mine.code.toLowerCase().includes(search.toLowerCase()) ||
      mine.coalfield.toLowerCase().includes(search.toLowerCase()) ||
      mine.operator.toLowerCase().includes(search.toLowerCase());

    const matchesType = typeFilter === "ALL" || mine.type === typeFilter;
    const matchesStatus =
      statusFilter === "ALL" ||
      mine.status === statusFilter ||
      (statusFilter === "Decommissioned" && (mine.status === "Decommissioned" || mine.status === "Inactive"));

    return matchesSearch && matchesType && matchesStatus;
  });

  const handleOpenDetail = async (mineId) => {
    try {
      const data = await getMineById(mineId);
      setSelectedMineDetail(data);
    } catch (err) {
      alert("Failed to load mine details: " + err.message);
    }
  };

  const handleCreateMine = async (e) => {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    try {
      const latNum = parseFloat(formData.latitude);
      const lngNum = parseFloat(formData.longitude);
      await createMine({
        ...formData,
        capacity_mtpa: Number(formData.capacity_mtpa),
        area_sq_km: Number(formData.area_sq_km),
        coordinates: {
          lat: isNaN(latNum) ? 23.7 : latNum,
          lng: isNaN(lngNum) ? 86.4 : lngNum,
        },
        latitude: isNaN(latNum) ? 23.7 : latNum,
        longitude: isNaN(lngNum) ? 86.4 : lngNum,
      });
      setIsAddModalOpen(false);
      setFormData({
        code: "",
        name: "",
        type: "Opencast",
        coalfield: "",
        state: "Jharkhand",
        operator: "Coal India Limited (CIL)",
        capacity_mtpa: 5.0,
        area_sq_km: 12.0,
        status: "Active",
        safety_rating: "A",
        latitude: 23.7431,
        longitude: 86.4172,
        manager_name: "",
        contact_phone: "",
      });
      setActionNotice("Mine site successfully registered into national registry.");
      setTimeout(() => setActionNotice(null), 5000);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (mine, e) => {
    e?.stopPropagation();
    let lat = 23.7;
    let lng = 86.4;
    if (mine.coordinates) {
      if (typeof mine.coordinates === "object") {
        lat = mine.coordinates.lat ?? mine.coordinates.latitude ?? lat;
        lng = mine.coordinates.lng ?? mine.coordinates.longitude ?? lng;
      } else if (typeof mine.coordinates === "string") {
        try {
          const parsed = JSON.parse(mine.coordinates);
          lat = parsed.lat ?? parsed.latitude ?? lat;
          lng = parsed.lng ?? parsed.longitude ?? lng;
        } catch {}
      }
    } else {
      if (mine.latitude !== undefined) lat = mine.latitude;
      if (mine.longitude !== undefined) lng = mine.longitude;
    }

    setEditingMine({
      id: mine.id,
      code: mine.code,
      name: mine.name,
      type: mine.type,
      coalfield: mine.coalfield,
      state: mine.state,
      operator: mine.operator,
      capacity_mtpa: mine.capacity_mtpa || 0,
      area_sq_km: mine.area_sq_km || 0,
      status: mine.status || "Active",
      safety_rating: mine.safety_rating || "A",
      dgms_tier: mine.dgms_tier || "Tier-1",
      manager_name: mine.manager_name || "",
      contact_phone: mine.contact_phone || "",
      latitude: lat,
      longitude: lng,
    });
    setFormError("");
    setIsEditModalOpen(true);
  };

  // Submit Edit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingMine) return;
    setFormError("");
    setIsSubmitting(true);

    const latNum = parseFloat(editingMine.latitude);
    const lngNum = parseFloat(editingMine.longitude);

    if (isNaN(latNum) || latNum < -90 || latNum > 90) {
      setFormError("Latitude must be a valid number between -90 and 90.");
      setIsSubmitting(false);
      return;
    }

    if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
      setFormError("Longitude must be a valid number between -180 and 180.");
      setIsSubmitting(false);
      return;
    }

    try {
      await updateMine(editingMine.id, {
        name: editingMine.name,
        type: editingMine.type,
        coalfield: editingMine.coalfield,
        state: editingMine.state,
        operator: editingMine.operator,
        capacity_mtpa: Number(editingMine.capacity_mtpa),
        area_sq_km: Number(editingMine.area_sq_km),
        status: editingMine.status,
        safety_rating: editingMine.safety_rating,
        dgms_tier: editingMine.dgms_tier,
        manager_name: editingMine.manager_name,
        contact_phone: editingMine.contact_phone,
        coordinates: { lat: latNum, lng: lngNum },
        latitude: latNum,
        longitude: lngNum,
      });

      setIsEditModalOpen(false);
      if (selectedMineDetail?.mine?.id === editingMine.id) {
        setSelectedMineDetail((prev) => ({
          ...prev,
          mine: {
            ...prev.mine,
            ...editingMine,
            coordinates: { lat: latNum, lng: lngNum },
            latitude: latNum,
            longitude: lngNum,
          },
        }));
      }
      setEditingMine(null);
      setActionNotice("Mine profile & geospatial coordinates updated successfully.");
      setTimeout(() => setActionNotice(null), 5000);
      if (onRefresh) {
        await onRefresh();
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Deactivate Confirmation
  const handleOpenDeactivate = (mine, e) => {
    e?.stopPropagation();
    setDeactivatingMine(mine);
    setIsDeactivateModalOpen(true);
  };

  // Confirm Deactivate
  const handleConfirmDeactivate = async () => {
    if (!deactivatingMine) return;
    setIsActionLoading(true);

    try {
      await deactivateMine(deactivatingMine.id);
      setIsDeactivateModalOpen(false);
      if (selectedMineDetail?.mine?.id === deactivatingMine.id) {
        setSelectedMineDetail((prev) => ({
          ...prev,
          mine: { ...prev.mine, status: "Decommissioned" },
        }));
      }
      setDeactivatingMine(null);
      setActionNotice(
        `Mine ${deactivatingMine.code} (${deactivatingMine.name}) has been decommissioned. Historical records preserved.`
      );
      setTimeout(() => setActionNotice(null), 6000);
      onRefresh();
    } catch (err) {
      alert("Failed to decommission mine: " + err.message);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Reactivate Mine
  const handleReactivate = async (mine, e) => {
    e?.stopPropagation();
    if (!confirm(`Reactivate mine ${mine.code} (${mine.name}) for active operations?`)) {
      return;
    }
    setIsActionLoading(true);

    try {
      await reactivateMine(mine.id);
      if (selectedMineDetail?.mine?.id === mine.id) {
        setSelectedMineDetail((prev) => ({
          ...prev,
          mine: { ...prev.mine, status: "Active" },
        }));
      }
      setActionNotice(`Mine ${mine.code} (${mine.name}) has been reactivated to Active status.`);
      setTimeout(() => setActionNotice(null), 5000);
      onRefresh();
    } catch (err) {
      alert("Failed to reactivate mine: " + err.message);
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Notification Banner */}
      {actionNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 flex items-center justify-between shadow-xs animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
            {isScopedUser ? "Assigned Coal Mine Site" : "Coal Mining Sites & Assets Directory"}
          </h1>
          <p className="text-sm text-[#64748B]">
            {isScopedUser
              ? "Comprehensive operational, statutory, and asset registry for your designated mine"
              : "National directory of active, under-maintenance, and decommissioned coal mines under statutory oversight"}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center space-x-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#14213D] shadow-xs hover:bg-amber-400 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Register Mine Site</span>
            </button>
          </div>
        )}
      </div>

      {/* Role Banner for Scoped Mine Users (Manager & Inspector) */}
      {isScopedUser && (
        <div
          className={`rounded-xl border p-4 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${
            assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
              ? "border-rose-300 bg-rose-50/90 text-rose-900"
              : "border-[#D8E1ED] bg-[#EAF0F8] text-[#17233B]"
          }`}
        >
          <div>
            <span className="text-xs font-bold uppercase tracking-wide flex items-center gap-1.5">
              {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive" ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              ) : null}
              {isMineManager ? "Mine Manager Workspace" : "Mine Inspector Workspace"}:{" "}
              {assignedMine?.name || "Assigned Mine"} ({assignedMine?.code || "MINE-JH-01"})
            </span>
            <p className="text-[11px] mt-0.5 opacity-90">
              {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                ? "NOTICE: This coal mine has been decommissioned by the Administrator. Active field inspections and sensor telemetry ingestion are suspended. Historical data is preserved for statutory review."
                : "Access is restricted to your designated mine site. Cross-mine administration, site decommissioning, and new site registrations are managed by Admin."}
            </p>
          </div>
          <span
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border ${
              assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
                ? "bg-rose-100 text-rose-800 border-rose-300"
                : "bg-white text-[#1E3A5F] border-[#D8E1ED]"
            }`}
          >
            {assignedMine?.status === "Decommissioned" || assignedMine?.status === "Inactive"
              ? "Site Decommissioned"
              : "Assigned Site Only"}
          </span>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            placeholder="Search by mine name, code, operator, or coalfield..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[#D8E1ED] bg-white pl-9 pr-4 py-2 text-xs text-[#17233B] placeholder:text-[#64748B] focus:border-[#F59E0B] focus:outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 text-xs text-[#64748B]">
            <Filter className="h-3.5 w-3.5" />
            <span>Type:</span>
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-[#D8E1ED] bg-white px-2.5 py-1.5 text-xs text-[#17233B] outline-none"
          >
            <option value="ALL">All Types</option>
            <option value="Opencast">Opencast</option>
            <option value="Underground">Underground</option>
            <option value="Mixed">Mixed</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#D8E1ED] bg-white px-2.5 py-1.5 text-xs text-[#17233B] outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="High Risk">High Risk</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Decommissioned">Decommissioned / Inactive</option>
          </select>
        </div>
      </div>

      {/* Mines Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredMines.length === 0 ? (
          <div className="col-span-full py-12 text-center text-sm text-[#64748B]">
            No coal mines matching your filter criteria.
          </div>
        ) : (
          filteredMines.map((mine) => {
            const score = Number(mine.compliance_score ?? 100);
            const isHighRisk = mine.status === "High Risk";
            const isDecommissioned = mine.status === "Decommissioned" || mine.status === "Inactive";

            return (
              <div
                key={mine.id}
                onClick={() => handleOpenDetail(mine.id)}
                className={`group cursor-pointer rounded-xl border p-5 shadow-xs transition hover:shadow-md flex flex-col justify-between ${
                  isDecommissioned
                    ? "border-slate-300 bg-slate-50/70 hover:border-slate-400 opacity-80"
                    : isHighRisk
                    ? "border-rose-300 bg-rose-50/30 hover:border-rose-400"
                    : "border-[#D8E1ED] bg-white hover:border-[#1E3A5F]/40"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-semibold text-[#1E3A5F]">
                          {mine.code}
                        </span>
                        {isDecommissioned && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-300">
                            DECOMMISSIONED
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-bold text-[#14213D] group-hover:text-[#F59E0B] transition">
                        {mine.name}
                      </h3>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        isDecommissioned
                          ? "bg-slate-200 text-slate-700"
                          : mine.safety_rating === "A"
                          ? "bg-emerald-100 text-emerald-800"
                          : mine.safety_rating === "B"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {isDecommissioned ? "Archived" : `DGMS Tier-${mine.safety_rating}`}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center space-x-1.5 text-xs text-[#64748B]">
                    <MapPin className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                    <span>
                      {mine.coalfield}, {mine.state}
                    </span>
                  </div>

                  {mine.coordinates && (
                    <div className="mt-1 flex items-center space-x-1 text-[11px] text-[#64748B] font-mono">
                      <span>📍</span>
                      <span>
                        {Number(mine.coordinates.lat ?? mine.coordinates.latitude ?? 0).toFixed(4)}°N,{" "}
                        {Number(mine.coordinates.lng ?? mine.coordinates.longitude ?? 0).toFixed(4)}°E
                      </span>
                    </div>
                  )}

                  <div className="mt-2 text-xs text-[#64748B]">
                    Operator: <strong className="text-[#17233B]">{mine.operator}</strong>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#D8E1ED] pt-3 text-center text-xs">
                    <div>
                      <span className="text-[#64748B] block">Type</span>
                      <span className="font-semibold text-[#17233B]">{mine.type}</span>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">Capacity</span>
                      <span className="font-semibold text-[#17233B]">{mine.capacity_mtpa} MTPA</span>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">Compliance</span>
                      <span
                        className={`font-bold ${
                          isDecommissioned
                            ? "text-[#64748B]"
                            : score >= 90
                            ? "text-emerald-600"
                            : score >= 75
                            ? "text-amber-600"
                            : "text-rose-600"
                        }`}
                      >
                        {score}%
                      </span>
                    </div>
                  </div>

                  {mine.open_violations_count > 0 ? (
                    <div className="mt-3 flex items-center justify-between rounded-md bg-rose-100/60 px-2.5 py-1 text-xs text-rose-800">
                      <span className="flex items-center gap-1 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                        {mine.open_violations_count} Active Violations
                      </span>
                      {mine.critical_violations_count > 0 && (
                        <span className="font-bold text-rose-700">
                          ({mine.critical_violations_count} Critical)
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{isDecommissioned ? "Archived Site" : "Statutory Compliant"}</span>
                    </div>
                  )}
                </div>

                {/* Admin Lifecycle Action Controls */}
                {isAdmin && (
                  <div className="mt-4 pt-3 border-t border-[#D8E1ED] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleOpenEdit(mine, e)}
                      className="inline-flex items-center space-x-1 rounded-md border border-[#D8E1ED] bg-white px-2.5 py-1 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] transition shadow-2xs cursor-pointer"
                      title="Edit mine parameters"
                    >
                      <Edit className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>Edit</span>
                    </button>

                    {isDecommissioned ? (
                      <button
                        type="button"
                        onClick={(e) => handleReactivate(mine, e)}
                        disabled={isActionLoading}
                        className="inline-flex items-center space-x-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition shadow-2xs cursor-pointer"
                        title="Reactivate mine site for active operations"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Reactivate</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleOpenDeactivate(mine, e)}
                        disabled={isActionLoading}
                        className="inline-flex items-center space-x-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition shadow-2xs cursor-pointer"
                        title="Decommission mine site and suspend operations"
                      >
                        <Ban className="h-3.5 w-3.5 text-rose-600" />
                        <span>Deactivate</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Mine Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-[#D8E1ED]">
            <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-3">
              <h3 className="text-lg font-bold text-[#14213D]">Register New Coal Mine Site</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-[#64748B] hover:text-[#14213D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateMine} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Mine Site Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MINE-CG-06"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Mine Classification</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  >
                    <option value="Opencast">Opencast</option>
                    <option value="Underground">Underground</option>
                    <option value="Mixed">Mixed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700">Official Mine Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dipka Mega Opencast Project"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Coalfield Basin</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Korba Coalfield"
                    value={formData.coalfield}
                    onChange={(e) => setFormData({ ...formData, coalfield: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">State</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chhattisgarh"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Operating Subsidiary / Co</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SECL / CIL"
                    value={formData.operator}
                    onChange={(e) => setFormData({ ...formData, operator: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Production Capacity (MTPA)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.capacity_mtpa}
                    onChange={(e) => setFormData({ ...formData, capacity_mtpa: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Manager Name</label>
                  <input
                    type="text"
                    placeholder="e.g. K. R. Sharma"
                    value={formData.manager_name}
                    onChange={(e) => setFormData({ ...formData, manager_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Contact Phone</label>
                  <input
                    type="text"
                    placeholder="+91 9xxxx xxxxx"
                    value={formData.contact_phone}
                    onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-amber-50/60 p-3 border border-amber-200">
                <span className="block font-semibold text-amber-900 text-xs mb-1">
                  Geospatial Coordinates (Risk Heatmap)
                </span>
                <p className="text-[11px] text-amber-700 mb-2">
                  Controls the exact pin location of this mine on the National Risk Heatmap.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700">Latitude (°N)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 23.7431"
                      value={formData.latitude}
                      onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-amber-500 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">Longitude (°E)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 86.4172"
                      value={formData.longitude}
                      onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-amber-500 font-mono text-xs"
                    />
                  </div>
                </div>
                {STATE_COORDINATE_PRESETS[formData.state] && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = STATE_COORDINATE_PRESETS[formData.state];
                      setFormData({
                        ...formData,
                        latitude: p.lat,
                        longitude: p.lng,
                        coalfield: formData.coalfield || p.coalfield,
                        operator: formData.operator || p.operator,
                      });
                    }}
                    className="mt-2.5 inline-flex items-center gap-1 rounded bg-amber-100/90 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200 transition cursor-pointer"
                  >
                    <span>📍 Auto-fill {formData.state} Coalfield Coordinates ({STATE_COORDINATE_PRESETS[formData.state].lat}°N, {STATE_COORDINATE_PRESETS[formData.state].lng}°E)</span>
                  </button>
                )}
              </div>

              <div className="mt-5 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-4">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-lg border border-[#D8E1ED] px-4 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#14213D] hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Registering..." : "Save Mine Site"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Mine Modal (Admin Only) */}
      {isEditModalOpen && editingMine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-[#D8E1ED]">
            <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#14213D]">Edit Mine Profile</h3>
                <span className="font-mono text-xs font-semibold text-[#1E3A5F]">
                  {editingMine.code}
                </span>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-[#64748B] hover:text-[#14213D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700">Official Mine Name</label>
                <input
                  type="text"
                  required
                  value={editingMine.name}
                  onChange={(e) => setEditingMine({ ...editingMine, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Classification</label>
                  <select
                    value={editingMine.type}
                    onChange={(e) => setEditingMine({ ...editingMine, type: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  >
                    <option value="Opencast">Opencast</option>
                    <option value="Underground">Underground</option>
                    <option value="Mixed">Mixed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Status</label>
                  <select
                    value={editingMine.status}
                    onChange={(e) => setEditingMine({ ...editingMine, status: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  >
                    <option value="Active">Active</option>
                    <option value="High Risk">High Risk</option>
                    <option value="Under Maintenance">Under Maintenance</option>
                    <option value="Decommissioned">Decommissioned</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Coalfield Basin</label>
                  <input
                    type="text"
                    required
                    value={editingMine.coalfield}
                    onChange={(e) => setEditingMine({ ...editingMine, coalfield: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">State</label>
                  <input
                    type="text"
                    required
                    value={editingMine.state}
                    onChange={(e) => setEditingMine({ ...editingMine, state: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Operating Subsidiary / Co</label>
                  <input
                    type="text"
                    required
                    value={editingMine.operator}
                    onChange={(e) => setEditingMine({ ...editingMine, operator: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Production Capacity (MTPA)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingMine.capacity_mtpa}
                    onChange={(e) => setEditingMine({ ...editingMine, capacity_mtpa: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Safety Rating</label>
                  <select
                    value={editingMine.safety_rating}
                    onChange={(e) => setEditingMine({ ...editingMine, safety_rating: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  >
                    <option value="A">Rating A (Excellent)</option>
                    <option value="B">Rating B (Satisfactory)</option>
                    <option value="C">Rating C (Action Required)</option>
                    <option value="D">Rating D (High Risk)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">DGMS Tier</label>
                  <select
                    value={editingMine.dgms_tier}
                    onChange={(e) => setEditingMine({ ...editingMine, dgms_tier: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  >
                    <option value="Tier-1">Tier-1 (National Priority)</option>
                    <option value="Tier-2">Tier-2 (Regional)</option>
                    <option value="Tier-3">Tier-3 (Local)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700">Manager Name</label>
                  <input
                    type="text"
                    value={editingMine.manager_name}
                    onChange={(e) => setEditingMine({ ...editingMine, manager_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">Contact Phone</label>
                  <input
                    type="text"
                    value={editingMine.contact_phone}
                    onChange={(e) => setEditingMine({ ...editingMine, contact_phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-amber-50/60 p-3 border border-amber-200">
                <span className="block font-semibold text-amber-900 text-xs mb-1">
                  Geospatial Coordinates (Risk Heatmap)
                </span>
                <p className="text-[11px] text-amber-700 mb-2">
                  Controls the exact pin location of this mine on the National Risk Heatmap.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700">Latitude (°N)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 23.7431"
                      value={editingMine.latitude}
                      onChange={(e) => setEditingMine({ ...editingMine, latitude: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-amber-500 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">Longitude (°E)</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 86.4172"
                      value={editingMine.longitude}
                      onChange={(e) => setEditingMine({ ...editingMine, longitude: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-amber-500 font-mono text-xs"
                    />
                  </div>
                </div>
                {STATE_COORDINATE_PRESETS[editingMine.state] && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = STATE_COORDINATE_PRESETS[editingMine.state];
                      setEditingMine({
                        ...editingMine,
                        latitude: p.lat,
                        longitude: p.lng,
                      });
                    }}
                    className="mt-2.5 inline-flex items-center gap-1 rounded bg-amber-100/90 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200 transition cursor-pointer"
                  >
                    <span>📍 Auto-fill {editingMine.state} Coalfield Coordinates ({STATE_COORDINATE_PRESETS[editingMine.state].lat}°N, {STATE_COORDINATE_PRESETS[editingMine.state].lng}°E)</span>
                  </button>
                )}
              </div>

              <div className="mt-5 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="rounded-lg border border-[#D8E1ED] px-4 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#14213D] hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Updating..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate / Decommission Confirmation Dialog (Admin Only) */}
      {isDeactivateModalOpen && deactivatingMine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#D8E1ED] animate-scaleIn">
            <div className="flex items-center space-x-3 text-rose-600 pb-3 border-b border-[#D8E1ED]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 shrink-0">
                <Ban className="h-6 w-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#14213D]">Decommission Mine Site</h3>
                <span className="font-mono text-xs text-rose-700 font-semibold">
                  {deactivatingMine.code} — {deactivatingMine.name}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#17233B]">
              <p>
                Are you sure you want to <strong>deactivate / decommission</strong> this coal mine?
              </p>
              <div className="rounded-lg bg-rose-50/80 p-3 text-rose-900 border border-rose-200 space-y-1.5">
                <div className="font-bold">What happens next:</div>
                <ul className="list-disc list-inside space-y-1 text-[11px]">
                  <li>The mine will be marked <strong>Decommissioned</strong>.</li>
                  <li>Assigned Managers and Inspectors will be barred from conducting new inspections or ingesting telemetry.</li>
                  <li>Historical inspections, telemetry, violations, and CAPA remain <strong>permanently preserved</strong>.</li>
                  <li>Administrator can view historical records and reactivate the mine at any time.</li>
                </ul>
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-4">
              <button
                type="button"
                onClick={() => setIsDeactivateModalOpen(false)}
                disabled={isActionLoading}
                className="rounded-lg border border-[#D8E1ED] px-4 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivate}
                disabled={isActionLoading}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {isActionLoading ? "Decommissioning..." : "Confirm Deactivate Mine"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mine Detail Modal */}
      {selectedMineDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl border border-[#D8E1ED] max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#D8E1ED] pb-4">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-xs font-bold text-[#F59E0B]">
                    {selectedMineDetail.mine.code}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-bold ${
                      selectedMineDetail.mine.status === "Active"
                        ? "bg-emerald-100 text-emerald-800"
                        : selectedMineDetail.mine.status === "Decommissioned" || selectedMineDetail.mine.status === "Inactive"
                        ? "bg-slate-200 text-slate-700"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {selectedMineDetail.mine.status}
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-bold text-[#14213D]">
                  {selectedMineDetail.mine.name}
                </h2>
                <p className="text-xs text-[#64748B] flex flex-wrap items-center gap-1.5 mt-1">
                  <span>{selectedMineDetail.mine.coalfield} • {selectedMineDetail.mine.state} • Operator: {selectedMineDetail.mine.operator}</span>
                  {selectedMineDetail.mine.coordinates && (
                    <span className="font-mono text-amber-900 bg-[#FFF2D6] px-2 py-0.5 rounded border border-[#F59E0B]/40 text-[11px] font-semibold">
                      📍 {Number(selectedMineDetail.mine.coordinates.lat ?? selectedMineDetail.mine.coordinates.latitude ?? 0).toFixed(4)}°N,{" "}
                      {Number(selectedMineDetail.mine.coordinates.lng ?? selectedMineDetail.mine.coordinates.longitude ?? 0).toFixed(4)}°E
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={() => setSelectedMineDetail(null)}
                className="text-[#64748B] hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Quick Stats Grid */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg bg-[#EAF0F8] p-3 border border-[#D8E1ED]">
                <span className="text-[#64748B] block">Mining Method</span>
                <strong className="text-[#14213D] text-sm">{selectedMineDetail.mine.type}</strong>
              </div>
              <div className="rounded-lg bg-[#EAF0F8] p-3 border border-[#D8E1ED]">
                <span className="text-[#64748B] block">Annual Capacity</span>
                <strong className="text-[#14213D] text-sm">{selectedMineDetail.mine.capacity_mtpa} MTPA</strong>
              </div>
              <div className="rounded-lg bg-[#EAF0F8] p-3 border border-[#D8E1ED]">
                <span className="text-[#64748B] block">DGMS Safety Tier</span>
                <strong className="text-[#14213D] text-sm">Rating {selectedMineDetail.mine.safety_rating}</strong>
              </div>
              <div className="rounded-lg bg-[#EAF0F8] p-3 border border-[#D8E1ED]">
                <span className="text-[#64748B] block">Compliance Index</span>
                <strong className="text-emerald-600 text-sm font-bold">
                  {selectedMineDetail.mine.compliance_score}%
                </strong>
              </div>
            </div>

            {/* Violations in this mine */}
            <div className="mt-6">
              <h4 className="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                Historical &amp; Active Violations ({selectedMineDetail.violations.length})
              </h4>
              <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                {selectedMineDetail.violations.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-2">No recorded violations for this mine.</p>
                ) : (
                  selectedMineDetail.violations.map((v) => (
                    <div key={v.id} className="rounded-lg border border-[#D8E1ED] p-2.5 text-xs bg-[#EAF0F8]/50">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#14213D]">{v.title}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            v.severity === "Critical" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {v.severity} • {v.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[#64748B] text-[11px]">{v.description}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Telemetry Readings */}
            <div className="mt-6 border-t border-[#D8E1ED] pt-4">
              <h4 className="text-sm font-bold text-[#14213D]">Latest Environmental &amp; Gas Telemetry</h4>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EAF0F8] text-[#14213D] font-bold border-b border-[#D8E1ED]">
                    <tr>
                      <th className="py-2 px-2.5">Location</th>
                      <th className="py-2 px-2.5">CH4 (%)</th>
                      <th className="py-2 px-2.5">CO (ppm)</th>
                      <th className="py-2 px-2.5">PM10</th>
                      <th className="py-2 px-2.5">Noise dB</th>
                      <th className="py-2 px-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8E1ED]">
                    {selectedMineDetail.telemetry.slice(0, 4).map((t) => (
                      <tr key={t.id} className="hover:bg-[#EAF0F8]/40 transition-colors">
                        <td className="py-1.5 px-2.5 text-[#17233B] truncate max-w-[150px]">{t.location_name}</td>
                        <td className="py-1.5 px-2.5 font-semibold text-[#14213D]">{t.methane_ch4}%</td>
                        <td className="py-1.5 px-2.5 text-[#17233B]">{t.carbon_monoxide_co}</td>
                        <td className="py-1.5 px-2.5 text-[#17233B]">{t.pm10}</td>
                        <td className="py-1.5 px-2.5 text-[#17233B]">{t.ambient_noise_db}</td>
                        <td className="py-1.5 px-2.5">
                          <span
                            className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                              t.status === "NORMAL" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 flex justify-between items-center border-t border-[#D8E1ED] pt-4">
              {isAdmin && (
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenEdit(selectedMineDetail.mine);
                    }}
                    className="rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] cursor-pointer"
                  >
                    Edit Mine
                  </button>
                  {selectedMineDetail.mine.status === "Decommissioned" || selectedMineDetail.mine.status === "Inactive" ? (
                    <button
                      type="button"
                      onClick={() => handleReactivate(selectedMineDetail.mine)}
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      Reactivate Mine
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenDeactivate(selectedMineDetail.mine);
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Deactivate Mine
                    </button>
                  )}
                </div>
              )}
              <div className="ml-auto">
                <button
                  onClick={() => setSelectedMineDetail(null)}
                  className="rounded-lg border border-[#D8E1ED] bg-white px-4 py-2 text-xs font-semibold text-[#14213D] hover:bg-[#EAF0F8] cursor-pointer transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
