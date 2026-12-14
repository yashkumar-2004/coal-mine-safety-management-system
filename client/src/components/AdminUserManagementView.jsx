import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Filter,
  IdCard,
  Plus,
  RefreshCw,
  Search,
  Shield,
  UserCheck,
  Users,
  X,
} from "./Icons.jsx";
import {
  createEmployee,
  getEmployees,
  getUsers,
  updateEmployee,
  updateEmployeeStatus,
  updateUserStatus,
} from "../lib/api.js";

export function AdminUserManagementView({ allMines = [], onUserUpdated }) {
  const [activeSubTab, setActiveSubTab] = useState("registry"); // 'registry' or 'users'
  const [employees, setEmployees] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [mineFilter, setMineFilter] = useState("ALL");

  // Add Employee to Registry Modal State
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const [isSubmittingEmployee, setIsSubmittingEmployee] = useState(false);
  const [addEmployeeError, setAddEmployeeError] = useState("");
  const [newEmployeeData, setNewEmployeeData] = useState({
    employeeId: "",
    name: "",
    role: "MINE_INSPECTOR",
    assignedMineId: allMines[0]?.id || 1,
    employmentStatus: "ACTIVE",
  });

  // Edit Employee Modal State
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [editEmployeeName, setEditEmployeeName] = useState("");
  const [editEmployeeRole, setEditEmployeeRole] = useState("");
  const [editEmployeeMineId, setEditEmployeeMineId] = useState("");
  const [editEmployeeStatus, setEditEmployeeStatus] = useState("ACTIVE");
  const [isUpdatingEmployee, setIsUpdatingEmployee] = useState(false);
  const [editEmployeeError, setEditEmployeeError] = useState("");

  const loadData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [empData, usrData] = await Promise.all([
        getEmployees().catch(() => ({ employees: [] })),
        getUsers().catch(() => ({ users: [] })),
      ]);
      setEmployees(empData.employees || []);
      setUsers(usrData.users || []);
    } catch (err) {
      setError(err.message || "Failed to load management data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function initData() {
      try {
        const [empData, usrData] = await Promise.all([
          getEmployees().catch(() => ({ employees: [] })),
          getUsers().catch(() => ({ users: [] })),
        ]);
        if (!cancelled) {
          setEmployees(empData.employees || []);
          setUsers(usrData.users || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load management data");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    initData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Handle toggle status for employee in registry
  const handleToggleEmployeeStatus = async (employee) => {
    const newStatus = employee.employmentStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await updateEmployeeStatus(employee.id, newStatus);
      await loadData();
      if (onUserUpdated) onUserUpdated();
    } catch (err) {
      alert("Failed to update employee status: " + err.message);
    }
  };

  // Handle toggle status for user account
  const handleToggleUserStatus = async (user) => {
    const newStatus = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await updateUserStatus(user.id, newStatus);
      await loadData();
      if (onUserUpdated) onUserUpdated();
    } catch (err) {
      alert("Failed to update user status: " + err.message);
    }
  };

  // Handle adding a new authorized employee to registry
  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    setAddEmployeeError("");
    setIsSubmittingEmployee(true);

    try {
      await createEmployee({
        employeeId: newEmployeeData.employeeId.trim().toUpperCase(),
        name: newEmployeeData.name.trim(),
        role: newEmployeeData.role,
        assignedMineId: newEmployeeData.role === "ADMIN" ? null : Number(newEmployeeData.assignedMineId),
        employmentStatus: newEmployeeData.employmentStatus,
      });

      setIsAddEmployeeModalOpen(false);
      setNewEmployeeData({
        employeeId: "",
        name: "",
        role: "MINE_INSPECTOR",
        assignedMineId: allMines[0]?.id || 1,
        employmentStatus: "ACTIVE",
      });
      await loadData();
      if (onUserUpdated) onUserUpdated();
    } catch (err) {
      setAddEmployeeError(err.message || "Failed to add employee to registry");
    } finally {
      setIsSubmittingEmployee(false);
    }
  };

  // Handle opening edit modal for employee
  const handleOpenEditEmployee = (emp) => {
    setEditingEmployee(emp);
    setEditEmployeeName(emp.name);
    setEditEmployeeRole(emp.role);
    setEditEmployeeMineId(emp.assignedMineId ? String(emp.assignedMineId) : "");
    setEditEmployeeStatus(emp.employmentStatus || "ACTIVE");
    setEditEmployeeError("");
  };

  // Handle saving employee edits
  const handleSaveEditEmployee = async (e) => {
    e.preventDefault();
    setEditEmployeeError("");
    setIsUpdatingEmployee(true);

    try {
      await updateEmployee(editingEmployee.id, {
        name: editEmployeeName.trim(),
        role: editEmployeeRole,
        assignedMineId: editEmployeeRole === "ADMIN" ? null : editEmployeeMineId ? Number(editEmployeeMineId) : null,
        employmentStatus: editEmployeeStatus,
      });

      setEditingEmployee(null);
      await loadData();
      if (onUserUpdated) onUserUpdated();
    } catch (err) {
      setEditEmployeeError(err.message || "Failed to update employee");
    } finally {
      setIsUpdatingEmployee(false);
    }
  };

  // Filtered lists
  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      !search ||
      emp.name.toLowerCase().includes(search.toLowerCase()) ||
      emp.employeeId.toLowerCase().includes(search.toLowerCase()) ||
      (emp.userEmail && emp.userEmail.toLowerCase().includes(search.toLowerCase())) ||
      (emp.assignedMineName && emp.assignedMineName.toLowerCase().includes(search.toLowerCase())) ||
      (emp.assignedMineCode && emp.assignedMineCode.toLowerCase().includes(search.toLowerCase()));

    const matchesRole = roleFilter === "ALL" || emp.role === roleFilter;

    const matchesMine =
      mineFilter === "ALL" ||
      (mineFilter === "NONE" && !emp.assignedMineId) ||
      String(emp.assignedMineId) === String(mineFilter);

    return matchesSearch && matchesRole && matchesMine;
  });

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !search ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.employeeId && u.employeeId.toLowerCase().includes(search.toLowerCase())) ||
      (u.assignedMineName && u.assignedMineName.toLowerCase().includes(search.toLowerCase())) ||
      (u.assignedMineCode && u.assignedMineCode.toLowerCase().includes(search.toLowerCase()));

    const matchesRole = roleFilter === "ALL" || u.role === roleFilter;

    const matchesMine =
      mineFilter === "ALL" ||
      (mineFilter === "NONE" && !u.assignedMineId) ||
      String(u.assignedMineId) === String(mineFilter);

    return matchesSearch && matchesRole && matchesMine;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center space-x-2.5">
            <Users className="h-6 w-6 text-[#F59E0B]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
              Statutory User &amp; Mine Management
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#64748B]">
            Control the authorized Employee Registry (source of truth), manage mine assignments, roles, and user accounts.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={loadData}
            className="inline-flex items-center space-x-1.5 rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] transition shadow-xs cursor-pointer"
            title="Refresh records"
          >
            <RefreshCw className={`h-4 w-4 text-[#1E3A5F] ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setIsAddEmployeeModalOpen(true)}
            className="inline-flex items-center space-x-1.5 rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#14213D] shadow-xs hover:bg-[#F59E0B]/90 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Authorized Employee</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadData} className="font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Authorized Personnel</span>
            <IdCard className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#14213D]">{employees.length}</div>
          <span className="text-[11px] text-[#64748B]">In DGMS Employee Registry</span>
        </div>

        <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Registered Accounts</span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#14213D]">{users.length}</div>
          <span className="text-[11px] text-blue-600 font-medium">Signed up officers</span>
        </div>

        <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Mine Managers</span>
            <Building2 className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#14213D]">
            {employees.filter((e) => e.role === "MINE_MANAGER").length}
          </div>
          <span className="text-[11px] text-indigo-600 font-medium">Colliery oversight</span>
        </div>

        <div className="rounded-xl border border-[#D8E1ED] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Mine Inspectors</span>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[#14213D]">
            {employees.filter((e) => e.role === "MINE_INSPECTOR").length}
          </div>
          <span className="text-[11px] text-emerald-600 font-medium">Field inspection team</span>
        </div>
      </div>

      {/* Sub-Tab Navigation & Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#D8E1ED] pb-3">
          {/* Sub-Tabs */}
          <div className="flex space-x-2">
            <button
              onClick={() => setActiveSubTab("registry")}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "registry"
                  ? "bg-[#14213D] text-white shadow-xs"
                  : "bg-white text-[#1E3A5F] hover:bg-[#EAF0F8] border border-[#D8E1ED]"
              }`}
            >
              <IdCard className="h-3.5 w-3.5" />
              <span>Employee Registry ({employees.length})</span>
            </button>
            <button
              onClick={() => setActiveSubTab("users")}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === "users"
                  ? "bg-[#14213D] text-white shadow-xs"
                  : "bg-white text-[#1E3A5F] hover:bg-[#EAF0F8] border border-[#D8E1ED]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Registered Users ({users.length})</span>
            </button>
          </div>

          <div className="text-[11px] text-[#64748B]">
            {activeSubTab === "registry" ? (
              <span className="inline-flex items-center gap-1 text-amber-900 bg-[#FFF2D6] border border-amber-200 rounded px-2 py-0.5 font-medium">
                <Shield className="h-3 w-3 text-[#F59E0B]" />
                Source of Truth: Only employees registered here can create accounts
              </span>
            ) : (
              <span className="text-[#64748B]">
                Active login accounts registered by authorized employees
              </span>
            )}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-[#D8E1ED] bg-white p-3.5 shadow-xs">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              placeholder={
                activeSubTab === "registry"
                  ? "Search by Employee ID, Name, Assigned Mine, or Email..."
                  : "Search by Employee ID, Name, Email, or Mine..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-[#D8E1ED] bg-white pl-9 pr-4 py-1.5 text-xs text-[#17233B] placeholder:text-[#64748B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
            />
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="h-4 w-4 text-[#64748B] hidden sm:block" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="MINE_MANAGER">Mine Manager</option>
              <option value="MINE_INSPECTOR">Mine Inspector</option>
            </select>

            <select
              value={mineFilter}
              onChange={(e) => setMineFilter(e.target.value)}
              className="rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Mines</option>
              <option value="NONE">Unassigned / Global</option>
              {allMines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} - {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table View */}
      {activeSubTab === "registry" ? (
        /* ---------------- EMPLOYEE REGISTRY TABLE ---------------- */
        <div className="overflow-hidden rounded-xl border border-[#D8E1ED] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D] font-bold">
                <tr>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Authorized Name</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Coal Mine</th>
                  <th className="py-3 px-4">Employment Status</th>
                  <th className="py-3 px-4">Signup / User Status</th>
                  <th className="py-3 px-4">Created At</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E1ED]">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#64748B]">
                      <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#F59E0B] mb-2" />
                      Loading Employee Registry records...
                    </td>
                  </tr>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#64748B]">
                      No employees match the filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isAdmin = emp.role === "ADMIN";
                    const isManager = emp.role === "MINE_MANAGER";
                    const isActive = emp.employmentStatus === "ACTIVE";
                    const isRegistered = emp.isRegistered;

                    return (
                      <tr key={emp.id} className="hover:bg-[#EAF0F8]/40 transition">
                        {/* Employee ID */}
                        <td className="py-3 px-4 font-mono font-bold text-[#14213D]">
                          {emp.employeeId}
                        </td>

                        {/* Name */}
                        <td className="py-3 px-4 font-semibold text-[#14213D]">
                          {emp.name}
                        </td>

                        {/* Role */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-bold border ${
                              isAdmin
                                ? "bg-[#FFF2D6] text-amber-900 border-[#F59E0B]/40"
                                : isManager
                                ? "bg-[#EAF0F8] text-[#1E3A5F] border-[#D8E1ED]"
                                : "bg-emerald-50 text-emerald-800 border-emerald-200"
                            }`}
                          >
                            {isAdmin ? "Admin" : isManager ? "Mine Manager" : "Mine Inspector"}
                          </span>
                        </td>

                        {/* Assigned Mine */}
                        <td className="py-3 px-4">
                          {isAdmin ? (
                            <span className="inline-flex items-center text-[11px] font-semibold text-[#1E3A5F] bg-[#EAF0F8] border border-[#D8E1ED] rounded px-2 py-0.5">
                              ALL MINES (Global Access)
                            </span>
                          ) : emp.assignedMineCode ? (
                            <div className="flex flex-col">
                              <span className="font-bold text-[#14213D] text-[11px] flex items-center gap-1">
                                <Building2 className="h-3 w-3 text-[#F59E0B]" />
                                {emp.assignedMineCode}
                              </span>
                              <span className="text-[10px] text-[#64748B] truncate max-w-[190px]">
                                {emp.assignedMineName}
                              </span>
                            </div>
                          ) : (
                            <span className="text-rose-600 text-[11px] font-semibold bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5">
                              Unassigned
                            </span>
                          )}
                        </td>

                        {/* Employment Status */}
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              isActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            {isActive ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </td>

                        {/* Signup / User Account Status */}
                        <td className="py-3 px-4">
                          {isRegistered ? (
                            <div className="flex flex-col">
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 text-[11px]">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                Registered
                              </span>
                              <span className="font-mono text-[10px] text-[#64748B] truncate max-w-[170px]">
                                {emp.userEmail}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-[#FFF2D6] border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                              Pending Signup
                            </span>
                          )}
                        </td>

                        {/* Created At */}
                        <td className="py-3 px-4 text-[#64748B] text-[11px]">
                          {emp.createdAt ? new Date(emp.createdAt).toLocaleDateString() : "Seed"}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            onClick={() => handleOpenEditEmployee(emp)}
                            className="rounded border border-[#D8E1ED] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] transition cursor-pointer"
                          >
                            Assign Mine / Role
                          </button>

                          <button
                            onClick={() => handleToggleEmployeeStatus(emp)}
                            className={`rounded px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              isActive
                                ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                                : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                            }`}
                          >
                            {isActive ? "Deactivate" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ---------------- REGISTERED USERS TABLE ---------------- */
        <div className="overflow-hidden rounded-xl border border-[#D8E1ED] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D8E1ED] bg-[#EAF0F8] text-[#14213D] font-bold">
                <tr>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Coal Mine</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4">Created At</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E1ED]">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#64748B]">
                      <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#F59E0B] mb-2" />
                      Loading user accounts...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#64748B]">
                      No user accounts match the search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isAdmin = u.role === "ADMIN";
                    const isManager = u.role === "MINE_MANAGER";
                    const isActive = u.status === "ACTIVE";

                    return (
                      <tr key={u.id} className="hover:bg-[#EAF0F8]/40 transition">
                        <td className="py-3 px-4 font-mono font-bold text-[#14213D]">
                          {u.employeeId}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#14213D]">
                          {u.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#64748B]">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-bold border ${
                              isAdmin
                                ? "bg-[#FFF2D6] text-amber-900 border-[#F59E0B]/40"
                                : isManager
                                ? "bg-[#EAF0F8] text-[#1E3A5F] border-[#D8E1ED]"
                                : "bg-emerald-50 text-emerald-800 border-emerald-200"
                            }`}
                          >
                            {isAdmin ? "Admin" : isManager ? "Mine Manager" : "Mine Inspector"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {isAdmin ? (
                            <span className="inline-flex items-center text-[11px] font-semibold text-[#1E3A5F] bg-[#EAF0F8] border border-[#D8E1ED] rounded px-2 py-0.5">
                              ALL MINES (Global Oversight)
                            </span>
                          ) : u.assignedMineCode ? (
                            <div className="flex flex-col">
                              <span className="font-bold text-[#14213D] text-[11px] flex items-center gap-1">
                                <Building2 className="h-3 w-3 text-[#F59E0B]" />
                                {u.assignedMineCode}
                              </span>
                              <span className="text-[10px] text-[#64748B] truncate max-w-[190px]">
                                {u.assignedMineName}
                              </span>
                            </div>
                          ) : (
                            <span className="text-rose-600 text-[11px] font-semibold bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isActive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            {isActive ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#64748B] text-[11px]">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "Seed"}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            onClick={() => handleToggleUserStatus(u)}
                            className={`rounded px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              isActive
                                ? "text-rose-700 bg-rose-50 hover:bg-rose-100"
                                : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                            }`}
                          >
                            {isActive ? "Deactivate" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add Employee to Employee Registry */}
      {isAddEmployeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#D8E1ED] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#14213D]">Add Employee to Registry</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Pre-authorize an officer in the Employee Registry so they can register their account
                </p>
              </div>
              <button
                onClick={() => setIsAddEmployeeModalOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#EAF0F8] hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {addEmployeeError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                {addEmployeeError}
              </div>
            )}

            <form onSubmit={handleCreateEmployee} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">Employee ID *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. INS002, MGR005"
                    value={newEmployeeData.employeeId}
                    onChange={(e) =>
                      setNewEmployeeData({ ...newEmployeeData, employeeId: e.target.value.toUpperCase() })
                    }
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] uppercase focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#64748B]">Must be unique (used during signup)</span>
                </div>

                <div>
                  <label className="block font-semibold text-[#17233B]">Authorized Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Suresh Kumar"
                    value={newEmployeeData.name}
                    onChange={(e) => setNewEmployeeData({ ...newEmployeeData, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#64748B]">User must enter this exact name</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#17233B]">Statutory Role *</label>
                  <select
                    value={newEmployeeData.role}
                    onChange={(e) => setNewEmployeeData({ ...newEmployeeData, role: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
                  >
                    <option value="MINE_INSPECTOR">Mine Inspector</option>
                    <option value="MINE_MANAGER">Mine Manager</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#17233B]">
                    Assigned Coal Mine {newEmployeeData.role !== "ADMIN" && <span className="text-[#F59E0B]">*</span>}
                  </label>
                  <select
                    disabled={newEmployeeData.role === "ADMIN"}
                    value={newEmployeeData.assignedMineId}
                    onChange={(e) =>
                      setNewEmployeeData({ ...newEmployeeData, assignedMineId: e.target.value })
                    }
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none cursor-pointer ${
                      newEmployeeData.role === "ADMIN"
                        ? "bg-[#EAF0F8] text-[#64748B] border-[#D8E1ED] cursor-not-allowed"
                        : "border-[#D8E1ED] bg-white text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                    }`}
                  >
                    {newEmployeeData.role === "ADMIN" ? (
                      <option value="">ALL MINES (Global Oversight)</option>
                    ) : (
                      allMines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#17233B]">Employment Status</label>
                <select
                  value={newEmployeeData.employmentStatus}
                  onChange={(e) =>
                    setNewEmployeeData({ ...newEmployeeData, employmentStatus: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE (Authorized to Signup &amp; Login)</option>
                  <option value="INACTIVE">INACTIVE (Registration Blocked)</option>
                </select>
              </div>

              <div className="mt-5 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddEmployeeModalOpen(false)}
                  className="rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEmployee}
                  className="rounded-lg bg-[#F59E0B] px-4 py-1.5 text-xs font-bold text-[#14213D] hover:bg-[#F59E0B]/90 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingEmployee ? "Adding..." : "Add to Employee Registry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Employee / Assign Mine / Change Role */}
      {editingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#D8E1ED] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D8E1ED] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#14213D]">Edit Authorized Employee</h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Update role, assigned mine, or status for <strong className="text-[#14213D]">{editingEmployee.employeeId}</strong>
                </p>
              </div>
              <button
                onClick={() => setEditingEmployee(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#EAF0F8] hover:text-[#14213D] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editEmployeeError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                {editEmployeeError}
              </div>
            )}

            <form onSubmit={handleSaveEditEmployee} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#17233B]">Authorized Name</label>
                <input
                  type="text"
                  required
                  value={editEmployeeName}
                  onChange={(e) => setEditEmployeeName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#17233B]">Statutory Role</label>
                <select
                  value={editEmployeeRole}
                  onChange={(e) => setEditEmployeeRole(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
                >
                  <option value="MINE_INSPECTOR">Mine Inspector</option>
                  <option value="MINE_MANAGER">Mine Manager</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#17233B]">
                  Assigned Coal Mine {editEmployeeRole !== "ADMIN" && <span className="text-[#F59E0B]">*</span>}
                </label>
                <select
                  disabled={editEmployeeRole === "ADMIN"}
                  value={editEmployeeMineId}
                  onChange={(e) => setEditEmployeeMineId(e.target.value)}
                  className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none cursor-pointer ${
                    editEmployeeRole === "ADMIN"
                      ? "bg-[#EAF0F8] text-[#64748B] border-[#D8E1ED] cursor-not-allowed"
                      : "border-[#D8E1ED] bg-white text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                  }`}
                >
                  {editEmployeeRole === "ADMIN" ? (
                    <option value="">ALL MINES (Global Oversight)</option>
                  ) : (
                    <>
                      <option value="">-- Select Coal Mine --</option>
                      {allMines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} - {m.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#17233B]">Employment Status</label>
                <select
                  value={editEmployeeStatus}
                  onChange={(e) => setEditEmployeeStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D8E1ED] bg-white px-3 py-1.5 text-xs text-[#17233B] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>

              <div className="mt-5 flex justify-end space-x-2 border-t border-[#D8E1ED] pt-3">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="rounded-lg border border-[#D8E1ED] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF0F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingEmployee}
                  className="rounded-lg bg-[#F59E0B] px-4 py-1.5 text-xs font-bold text-[#14213D] hover:bg-[#F59E0B]/90 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isUpdatingEmployee ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
