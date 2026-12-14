import { useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "../Icons.jsx";
import { loginUser } from "../../lib/api.js";

export function LoginView({ onLogin, onNavigate }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your work email or employee ID.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const data = await loginUser(email.trim(), password);
      if (data.token && data.user) {
        onLogin({
          ...data.user,
          token: data.token,
          rememberMe,
        });
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#D8E1ED] bg-white p-8 shadow-md">
      {/* Header */}
      <div className="text-center sm:text-left">
        <h2 className="text-2xl font-bold tracking-tight text-[#14213D]">Sign In to CoalGuard</h2>
        <p className="mt-1.5 text-xs text-[#64748B]">
          Enter your statutory credentials to access the compliance governance portal
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-medium">
          {error}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
        {/* Email / Employee ID Field */}
        <div>
          <label className="block font-semibold text-[#17233B]">Work Email or Employee ID</label>
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              placeholder="e.g. name@coalguard.com or INS001"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-4 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
          </div>
        </div>

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between">
            <label className="block font-semibold text-[#17233B]">Password</label>
            <button
              type="button"
              onClick={() => onNavigate("forgot-password")}
              className="text-[11px] font-semibold text-[#F59E0B] hover:text-amber-600 cursor-pointer transition"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative mt-1.5">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#D8E1ED] bg-white pl-10 pr-10 py-2.5 text-xs text-[#17233B] placeholder:text-slate-400 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none transition shadow-2xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              title={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#D8E1ED] text-[#F59E0B] focus:ring-[#F59E0B] cursor-pointer"
            />
            <span className="text-[#64748B] font-medium select-none">Remember my session</span>
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-xl bg-[#F59E0B] py-3 text-xs font-bold text-[#14213D] hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-[#F59E0B] focus:ring-offset-2 disabled:opacity-50 transition shadow-xs hover:shadow-sm cursor-pointer"
        >
          {isLoading ? "Authenticating with Government Server..." : "Sign In to Governance Portal"}
        </button>
      </form>

      {/* Footer Navigation */}
      <div className="mt-6 border-t border-[#D8E1ED] pt-4 text-center text-xs text-[#64748B]">
        Need statutory platform registration?{" "}
        <button
          type="button"
          onClick={() => onNavigate("signup")}
          className="font-bold text-[#F59E0B] hover:text-amber-600 cursor-pointer ml-1 underline-offset-2 hover:underline"
        >
          Sign up
        </button>
      </div>
    </div>
  );
}
