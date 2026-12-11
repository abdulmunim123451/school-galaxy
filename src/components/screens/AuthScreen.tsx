"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function AuthScreen() {
  const {
    db,
    currentUser,
    demoModeAllowed,
    loginAsDemoUser,
    loginWithCredentials,
    signupWithClassCode,
    sendPasswordReset,
    logout,
  } = useSchool();

  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [classCode, setClassCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (currentUser && currentUser.status === "banned") {
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="glass w-full max-w-md p-7 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FCA5A5]/15 text-[var(--danger)] flex items-center justify-center">
            <Ban className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold">Account Suspended</h1>
            <p className="text-[14px] text-[var(--muted)]">
              Your access to {db.settings.school_name} has been suspended by an administrator.
            </p>
          </div>
          <button
            onClick={() => void logout()}
            className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (currentUser && currentUser.status === "pending") {
    const cls = db.classes.find((c) => c.id === currentUser.class_id);
    return (
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="glass w-full max-w-md p-7 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FCD34D]/15 text-[var(--warning)] flex items-center justify-center">
            <Clock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold">Waiting for Approval</h1>
            <p className="text-[14px] text-[var(--muted)] leading-relaxed">
              Hi <span className="font-bold text-[var(--text)]">{currentUser.name}</span>, your
              request to join{" "}
              <span className="font-bold text-[var(--text)]">
                {cls?.name ?? "your class"}
              </span>{" "}
              has been sent. Your Class Admin or School Owner will approve your account shortly.
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-[var(--divider)] p-4 text-left text-xs text-[var(--muted)] space-y-1">
            <p className="font-bold text-[var(--text)]">Account Details</p>
            <p>Email: {currentUser.email}</p>
            {currentUser.student_id && <p>Student ID: {currentUser.student_id}</p>}
            <p>Status: Pending Admin Approval</p>
          </div>
          <button
            onClick={() => void logout()}
            className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
          >
            <LogOut className="w-4 h-4" />
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await loginWithCredentials(email, password);
        if (!res.ok) setError(res.error ?? "Unable to sign in.");
      } else if (mode === "signup") {
        if (!name.trim() || !email.trim() || !classCode.trim() || password.length < 6) {
          setError("Enter your name, email, class code, and a password (6+ characters).");
          setLoading(false);
          return;
        }
        const res = await signupWithClassCode({
          name,
          email,
          password,
          studentId,
          classCode,
        });
        if (!res.ok) setError(res.error ?? "Unable to sign up.");
        else if (res.message) {
          setInfo(res.message);
          setMode("login");
        }
      } else {
        const res = await sendPasswordReset(email);
        if (!res.ok) setError(res.error ?? "Could not send reset email.");
        else setInfo(res.message ?? "Password reset email sent.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-[28px] font-bold text-[var(--accent)]">
            {db.settings.school_name}
          </h1>
          <p className="text-[14px] text-[var(--muted)]">
            Private study hub for students, class admins, and school leadership.
          </p>
        </div>

        <div className="glass p-6 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-white/5 border border-[var(--divider)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
                setInfo(null);
              }}
              style={
                mode === "login" || mode === "forgot"
                  ? { background: "rgba(139,124,255,0.45)", color: "#F4F6FF" }
                  : undefined
              }
              className={`sg-touch rounded-lg text-[13px] font-bold transition-colors ${
                mode === "login" || mode === "forgot" ? "" : "text-[var(--muted)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
                setInfo(null);
              }}
              style={
                mode === "signup"
                  ? { background: "rgba(139,124,255,0.45)", color: "#F4F6FF" }
                  : undefined
              }
              className={`sg-touch rounded-lg text-[13px] font-bold transition-colors ${
                mode === "signup" ? "" : "text-[var(--muted)]"
              }`}
            >
              Join with Code
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FCA5A5]/15 border border-[#FCA5A5]/30 text-[var(--danger)] px-4 py-3 text-xs font-bold"
            >
              {error}
            </div>
          )}

          {info && (
            <div className="rounded-xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/30 text-[var(--success)] px-4 py-3 text-xs font-bold">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-bold text-[var(--muted)]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aisha Khan"
                    className="glass-input w-full px-3.5 text-[14px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-bold text-[var(--muted)]">
                      Class Code
                    </label>
                    <input
                      type="text"
                      required
                      value={classCode}
                      onChange={(e) => setClassCode(e.target.value)}
                      placeholder="GALAXY10A"
                      className="glass-input w-full px-3.5 text-[14px] font-bold uppercase"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-bold text-[var(--muted)]">
                      Student ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="SG-130"
                      className="glass-input w-full px-3.5 text-[14px]"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block text-[12px] font-bold text-[var(--muted)]">
                School Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@schoolgalaxy.edu"
                className="glass-input w-full px-3.5 text-[14px]"
              />
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[12px] font-bold text-[var(--muted)]">
                    Password
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setError(null);
                        setInfo(null);
                      }}
                      className="text-[12px] font-bold text-[var(--accent)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input w-full px-3.5 text-[14px]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-[14px] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : mode === "signup"
                ? "Request Class Access"
                : "Send Password Reset Link"}
              <ArrowRight className="w-4 h-4" />
            </button>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-[12px] font-bold text-[var(--muted)] hover:text-[var(--text)]"
              >
                Back to Sign In
              </button>
            )}
          </form>
        </div>

        {demoModeAllowed && (
          <div className="glass p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Demo Accounts (Local Preview)
              </p>
              <span className="text-[11px] font-bold text-[var(--accent)]">
                Code: GALAXY10A
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => loginAsDemoUser("usr-student-1")}
                className="glass glass-interactive px-3 py-2.5 text-left flex items-center gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Maya Lin</p>
                  <p className="text-[11px] text-[var(--muted)]">Student (10A)</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => loginAsDemoUser("usr-admin-10a")}
                className="glass glass-interactive px-3 py-2.5 text-left flex items-center gap-2.5"
              >
                <UserCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Zara Khan</p>
                  <p className="text-[11px] text-[var(--muted)]">Class Admin (10A)</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => loginAsDemoUser("usr-owner")}
                className="glass glass-interactive px-3 py-2.5 text-left flex items-center gap-2.5"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--accent-2)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Aarav Mehta</p>
                  <p className="text-[11px] text-[var(--muted)]">Owner (Full School)</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => loginAsDemoUser("usr-student-pending")}
                className="glass glass-interactive px-3 py-2.5 text-left flex items-center gap-2.5"
              >
                <KeyRound className="w-4 h-4 text-[var(--warning)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Nadia Patel</p>
                  <p className="text-[11px] text-[var(--muted)]">Pending Approval</p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
