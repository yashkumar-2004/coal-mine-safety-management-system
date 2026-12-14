import { useState } from "react";
import { Eye, EyeOff, IdCard, Lock, Mail, Shield, ShieldCheck, User } from "../Icons.jsx";
import { signupUser } from "../../lib/api.js";

export function SignUpView({ onNavigate, onRegistered }) {
  const [formData, setFormData] = useState({
    role: "ADMIN",
    name: "",
    email: "",
    employeeId: "",
    password: "",
    confirmPassword: "",
    agreeTerms: false,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const isAdmin = formData.role === "ADMIN";

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Full name is required";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Work email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please enter a valid work email address";
    }

    // Only require Employee ID if registering as Mine Manager or Mine Inspector
    if (!isAdmin && !formData.employeeId.trim()) {
      newErrors.employeeId = "Authorized Employee ID is required";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters long";
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Confirm password is required";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    if (!formData.agreeTerms) {
      newErrors.agreeTerms = "You must agree to the Terms of Service & Privacy Policy";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setIsLoading(true);

    try {
      const payload = {
        role: formData.role,
        name: formData.name.trim(),
        email: formData.email.trim(),
        employeeId: !isAdmin && formData.employeeId ? formData.employeeId.trim().toUpperCase() : undefined,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
      };

      const res = await signupUser(payload);

      setIsLoading(false);
      setIsSuccess(true);

      if (onRegistered) {
        onRegistered(res.user);
      }
    } catch (err) {
      setIsLoading(false);
      setServerError(
        err.message ||
          (isAdmin
            ? "Registration failed. Please check your information."
            : "Registration failed. Please verify your Employee ID and details.")
      );
    }
  };

  if (isSuccess) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-xs">
          <ShieldCheck className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-xl font-bold text-[#14213D]">
          {isAdmin ? "Administrator Account Created!" : "Account Created Successfully!"}
        </h3>
        <p className="mt-2 text-xs text-[#64748B] leading-relaxed max-w-sm mx-auto">
          {isAdmin
            ? "Your Administrator account has been registered successfully. You can now sign in using your email and password to manage mines, personnel, and compliance oversight."
            : "Account created successfully. You can now login using your Employee ID or email and password."}
        </p>
        <div className="mt-6 rounded-xl bg-[#EAF0F8] p-3.5 border border-[#D8E1ED] text-xs text-[#17233B] flex items-center justify-center gap-2">
          <Shield className="h-4 w-4 text-[#F59E0B]" />
          <span>
            {isAdmin
              ? "Full statutory administrative access granted."
              : "Role & coal mine assignment synchronized from Employee Registry."}
          </span>
        </div>
        <button
          onClick={() => onNavigate("login")}
          className="mt-6 w-full rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#14213D] hover:bg-amber-400 cursor-pointer transition shadow-xs hover:shadow-sm"
        >
          Proceed to Sign In Now
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D8E1ED] bg-white p-8 shadow-md">
      {/* Header */}
      <div className="text-center sm:text-left">
        <h2 className="text-2xl font-bold tracking-tight text-[#14213D]">Statutory Officer Registration</h2>
        <p className="mt-1.5 text-xs text-[#64748B]">
          {isAdmin
            ? "Create an Administrator account for national coal mine governance and employee delegation"
            : "Enter your authorized Employee ID to register your official compliance account"}
        </p>
      </div>

      {/* Role Selector Tabs */}
      <div className="mt-5">
        <label className="block font-semibold text-[#17233B] mb-1.5">
          Select Your Statutory Role <span className="text-[#F59E0B]">*</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setFormData({ ...formData, role: "ADMIN", employeeId: "" })}
            className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
              formData.role === "ADMIN"
                ? "border-[#F59E0B] bg-[#FFF2D6]/50 font-bold text-[#14213D] ring-2 ring-[#F59E0B]/40 shadow-xs"
                : "border-[#D8E1ED] bg-[#EAF0F8] text-[#64748B] hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-bold">Admin</div>
            <div className="text-[10px] text-[#64748B]">No Emp ID required</div>
          </button>
          <button
            type="button"
            onClick={() => setFormData({ ...formData, role: "MINE_MANAGER" })}
            className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
              formData.role === "MINE_MANAGER"
                ? "border-[#F59E0B] bg-[#FFF2D6]/50 font-bold text-[#14213D] ring-2 ring-[#F59E0B]/40 shadow-xs"
                : "border-[#D8E1ED] bg-[#EAF0F8] text-[#64748B] hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-bold">Mine Manager</div>
            <div className="text-[10px] text-[#64748B]">Requires Emp ID</div>
          </button>
          <button
            type="button"
            onClick={() => setFormData({ ...formData, role: "MINE_INSPECTOR" })}
            className={`rounded-xl border p-2.5 text-center transition cursor-pointer ${
              formData.role === "MINE_INSPECTOR"
                ? "border-[#F59E0B] bg-[#FFF2D6]/50 font-bold text-[#14213D] ring-2 ring-[#F59E0B]/40 shadow-xs"
                : "border-[#D8E1ED] bg-[#EAF0F8] text-[#64748B] hover:border-slate-300"
            }`}
          >
            <div className="text-xs font-bold">Mine Inspector</div>
            <div className="text-[10px] text-[#64748B]">Requires Emp ID</div>
          </button>
        </div>
      </div>

      {/* Identity Notice */}
      {isAdmin ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-[#17233B] flex items-start gap-2.5">
          <Shield className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="leading-tight">
            <strong className="text-[#14213D] block font-semibold mb-0.5">Administrator Signup:</strong>
            No pre-authorized Employee ID required. As an Administrator, you will have national oversight and the ability to register and assign Employee IDs to Mine Managers and Mine Inspectors.
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3 text-[11px] text-[#17233B] flex items-start gap-2.5">
          <Shield className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="leading-tight">
            <strong className="text-[#14213D] block font-semibold mb-0.5">Two-Stage Statutory Verification:</strong>
            Enter the Employee ID assigned to you by your Administrator. Your role and assigned coal mine will be securely verified from the official DGMS Employee Registry.
          </div>
        </div>
      )}

      {/* Server Error Message */}
      {serverError && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 leading-relaxed font-medium">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5 text-xs">
        {/* Employee ID (Only for Manager / Inspector) */}
        {!isAdmin && (
          <div>
            <label className="block font-semibold text-[#17233B]">
              Authorized Employee ID <span className="text-[#F59E0B]">*</span>
            </label>
            <div className="relative mt-1">
              <IdCard className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                placeholder={formData.role === "MINE_MANAGER" ? "e.g. MGR001" : "e.g. INS001"}
                value={formData.employeeId}
                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                className={`w-full rounded-xl border bg-white pl-10 pr-3 py-2 text-xs text-[#17233B] uppercase placeholder:text-slate-400 focus:outline-none transition shadow-2xs ${
                  errors.employeeId
                    ? "border-rose-500 focus:ring-1 focus:ring-rose-500"
                    : "border-[#D8E1ED] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                }`}
              />
            </div>
            {errors.employeeId ? (
              <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.employeeId}</p>
            ) : (
              <p className="mt-0.5 text-[10px] text-[#64748B]">
                Enter the Employee ID assigned to you in the Employee Registry by Admin
              </p>
            )}
          </div>
        )}

        {/* Full Name */}
        <div>
          <label className="block font-semibold text-[#17233B]">
            Full Name <span className="text-[#F59E0B]">*</span>
          </label>
          <div className="relative mt-1">
            <User className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              placeholder={isAdmin ? "e.g. Dr. Rajesh Sharma" : "Must match name in Employee Registry"}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full rounded-xl border bg-white pl-10 pr-3 py-2 text-xs text-[#17233B] placeholder:text-slate-400 focus:outline-none transition shadow-2xs ${
                errors.name
                  ? "border-rose-500 focus:ring-1 focus:ring-rose-500"
                  : "border-[#D8E1ED] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
              }`}
            />
          </div>
          {errors.name && <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.name}</p>}
        </div>

        {/* Work Email */}
        <div>
          <label className="block font-semibold text-[#17233B]">
            Official Work Email <span className="text-[#F59E0B]">*</span>
          </label>
          <div className="relative mt-1">
            <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              placeholder="e.g. yourname@coalguard.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={`w-full rounded-xl border bg-white pl-10 pr-4 py-2 text-xs text-[#17233B] placeholder:text-slate-400 focus:outline-none transition shadow-2xs ${
                errors.email
                  ? "border-rose-500 focus:ring-1 focus:ring-rose-500"
                  : "border-[#D8E1ED] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
              }`}
            />
          </div>
          {errors.email && <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.email}</p>}
        </div>

        {/* Passwords */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[#17233B]">Password</label>
            <div className="relative mt-1">
              <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Min. 6 characters"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className={`w-full rounded-xl border bg-white pl-10 pr-9 py-2 text-xs text-[#17233B] placeholder:text-slate-400 focus:outline-none transition shadow-2xs ${
                  errors.password
                    ? "border-rose-500 focus:ring-1 focus:ring-rose-500"
                    : "border-[#D8E1ED] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.password}</p>}
          </div>

          <div>
            <label className="block font-semibold text-[#17233B]">Confirm Password</label>
            <div className="relative mt-1">
              <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                className={`w-full rounded-xl border bg-white pl-10 pr-9 py-2 text-xs text-[#17233B] placeholder:text-slate-400 focus:outline-none transition shadow-2xs ${
                  errors.confirmPassword
                    ? "border-rose-500 focus:ring-1 focus:ring-rose-500"
                    : "border-[#D8E1ED] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B]"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.confirmPassword}</p>
            )}
          </div>
        </div>

        {/* Terms Checkbox */}
        <div className="pt-1">
          <label className="flex items-start space-x-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.agreeTerms}
              onChange={(e) => setFormData({ ...formData, agreeTerms: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-[#D8E1ED] text-[#F59E0B] focus:ring-[#F59E0B] cursor-pointer"
            />
            <span className="text-[11px] text-[#64748B] leading-tight">
              I certify that I am an authorized {isAdmin ? "administrator" : "personnel"} and agree to the{" "}
              <span className="text-amber-800 font-medium underline underline-offset-2">Statutory Terms</span> under
              DGMS compliance rules.
            </span>
          </label>
          {errors.agreeTerms && <p className="mt-1 text-[11px] text-rose-600 font-medium">{errors.agreeTerms}</p>}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="mt-2 w-full rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#14213D] hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] disabled:opacity-50 transition shadow-xs hover:shadow-sm cursor-pointer"
        >
          {isLoading
            ? isAdmin
              ? "Creating Administrator Account..."
              : "Validating with Employee Registry..."
            : isAdmin
            ? "Create Administrator Account"
            : "Verify & Create Account"}
        </button>
      </form>

      {/* Footer Navigation */}
      <div className="mt-5 border-t border-[#D8E1ED] pt-4 text-center text-xs text-[#64748B]">
        Already registered your official account?{" "}
        <button
          type="button"
          onClick={() => onNavigate("login")}
          className="font-bold text-[#F59E0B] hover:text-amber-600 cursor-pointer ml-1 underline-offset-2 hover:underline"
        >
          Sign in
        </button>
      </div>
    </div>
  );
}
