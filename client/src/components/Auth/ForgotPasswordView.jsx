import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "../Icons.jsx";
import { forgotPassword } from "../../lib/api.js";

export function ForgotPasswordView({ onNavigate, resetEmail, setResetEmail }) {
  const [email, setEmail] = useState(resetEmail || "");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your work email.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid work email address.");
      return;
    }

    setIsLoading(true);

    try {
      await forgotPassword(email.trim());
      if (setResetEmail) setResetEmail(email.trim());
      setIsSuccess(true);
    } catch (err) {
      setError(err.message || "Failed to process password reset request");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-md text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-xs">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-xl font-bold text-[#14213D]">Reset instructions sent</h3>
        <p className="mt-2 text-xs text-[#64748B]">
          Check your email (<strong className="text-[#14213D]">{email}</strong>) for further instructions to reset your statutory access password.
        </p>

        <div className="mt-6 space-y-2">
          <button
            onClick={() => onNavigate("reset-password")}
            className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#14213D] hover:bg-amber-400 cursor-pointer transition shadow-xs hover:shadow-sm"
          >
            Enter New Password (Demo Flow)
          </button>
          <button
            onClick={() => onNavigate("login")}
            className="w-full rounded-xl border border-[#D8E1ED] bg-[#EAF0F8] py-2.5 text-xs font-semibold text-[#17233B] hover:bg-[#EAF0F8]/80 cursor-pointer transition"
          >
            Return to Login
          </button>
        </div>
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
        <div className="flex items-center space-x-2">
          <KeyRound className="h-5 w-5 text-[#F59E0B]" />
          <h2 className="text-2xl font-bold tracking-tight text-[#14213D]">Reset your password</h2>
        </div>
        <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
          Enter your work email and we&apos;ll send instructions to reset your password.
        </p>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-[#17233B]">Work Email</label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="email"
              required
              placeholder="e.g. inspector@coalguard.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-4 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-xl bg-[#F59E0B] py-3 text-xs font-bold text-[#14213D] hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] disabled:opacity-50 transition shadow-xs hover:shadow-sm cursor-pointer"
        >
          {isLoading ? "Sending Instructions..." : "Send Reset Link"}
        </button>
      </form>

      <div className="mt-6 border-t border-[#D8E1ED] pt-4 text-center text-xs text-[#64748B]">
        Remember your password?{" "}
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
