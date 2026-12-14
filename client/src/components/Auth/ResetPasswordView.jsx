import { useState } from "react";
import { ArrowLeft, Check, CheckCircle2, Eye, EyeOff, Lock, Mail } from "../Icons.jsx";
import { resetPassword } from "../../lib/api.js";

export function ResetPasswordView({ onNavigate, resetEmail, setResetEmail }) {
  const [email, setEmail] = useState(resetEmail || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Requirements checks
  const hasMinLength = newPassword.length >= 8;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const allReqsMet = hasMinLength && hasUppercase && hasNumber && hasSpecial;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your work email.");
      return;
    }

    if (!newPassword) {
      setError("Please enter a new password.");
      return;
    }

    if (!allReqsMet) {
      setError("Please satisfy all password security requirements.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await resetPassword(email.trim(), newPassword, confirmPassword);
      if (setResetEmail) setResetEmail(email.trim());
      setIsSuccess(true);
    } catch (err) {
      setError(err.message || "Failed to update password");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-xs">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-xl font-bold text-[#14213D]">Password updated successfully</h3>
        <p className="mt-2 text-xs text-[#64748B]">
          Your statutory security credentials have been updated. You may now sign in with your new password.
        </p>
        <button
          onClick={() => onNavigate("login")}
          className="mt-6 w-full rounded-xl bg-[#F59E0B] py-3 text-xs font-bold text-[#14213D] hover:bg-amber-400 cursor-pointer transition shadow-xs hover:shadow-sm"
        >
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D8E1ED] bg-white p-8 shadow-md">
      {/* Header */}
      <button
        type="button"
        onClick={() => onNavigate("login")}
        className="inline-flex items-center space-x-1.5 text-xs font-medium text-[#64748B] hover:text-[#14213D] mb-4 transition cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Sign In</span>
      </button>

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#14213D]">Create New Password</h2>
        <p className="mt-1.5 text-xs text-[#64748B]">
          Set a secure statutory password for your CoalGuard account
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
        {/* Work Email */}
        <div>
          <label className="block font-semibold text-[#17233B]">Work Email</label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              placeholder="e.g. inspector@coalguard.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-4 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
          </div>
        </div>

        {/* New Password */}
        <div>
          <label className="block font-semibold text-[#17233B]">New Password</label>
          <div className="relative mt-1.5">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              required
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-10 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Confirm New Password */}
        <div>
          <label className="block font-semibold text-[#17233B]">Confirm New Password</label>
          <div className="relative mt-1.5">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type={showConfirm ? "text" : "password"}
              required
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-10 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Visual Password Requirements */}
        <div className="rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] p-3 text-[11px] space-y-1.5">
          <span className="block font-semibold text-[#14213D] text-xs mb-1">
            Password Requirements:
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <div className={`flex items-center space-x-1.5 ${hasMinLength ? "text-emerald-700 font-medium" : "text-[#64748B]"}`}>
              <Check className={`h-3.5 w-3.5 ${hasMinLength ? "text-emerald-600" : "text-slate-400"}`} />
              <span>At least 8 characters</span>
            </div>
            <div className={`flex items-center space-x-1.5 ${hasUppercase ? "text-emerald-700 font-medium" : "text-[#64748B]"}`}>
              <Check className={`h-3.5 w-3.5 ${hasUppercase ? "text-emerald-600" : "text-slate-400"}`} />
              <span>1 uppercase letter</span>
            </div>
            <div className={`flex items-center space-x-1.5 ${hasNumber ? "text-emerald-700 font-medium" : "text-[#64748B]"}`}>
              <Check className={`h-3.5 w-3.5 ${hasNumber ? "text-emerald-600" : "text-slate-400"}`} />
              <span>1 numeric digit</span>
            </div>
            <div className={`flex items-center space-x-1.5 ${hasSpecial ? "text-emerald-700 font-medium" : "text-[#64748B]"}`}>
              <Check className={`h-3.5 w-3.5 ${hasSpecial ? "text-emerald-600" : "text-slate-400"}`} />
              <span>1 special character</span>
            </div>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isLoading || !allReqsMet}
          className="w-full rounded-xl bg-[#F59E0B] py-3 text-xs font-bold text-[#14213D] hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] disabled:opacity-40 transition shadow-xs hover:shadow-sm cursor-pointer"
        >
          {isLoading ? "Updating..." : "Update Password"}
        </button>
      </form>

      <div className="mt-6 border-t border-[#D8E1ED] pt-4 text-center text-xs text-[#64748B]">
        <button
          type="button"
          onClick={() => onNavigate("login")}
          className="font-bold text-[#F59E0B] hover:text-amber-600 cursor-pointer underline-offset-2 hover:underline"
        >
          Return to Login
        </button>
      </div>
    </div>
  );
}
