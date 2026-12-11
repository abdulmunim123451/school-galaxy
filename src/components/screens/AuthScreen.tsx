"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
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
    loginAsDemoUser,
    loginWithCredentials,
    signupWithClassCode,
    logout,
  } = useSchool();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [classCode, setClassCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Waiting for approval screen (Screen 1)
  if (currentUser && currentUser.status === "pending") {
    const cls = db.classes.find((c) => c.id === currentUser.class_id);
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-page)]">
        <div className="sg-card w-full max-w-md p-7 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFF1CC] text-[#85600A] flex items-center justify-center">
            <Clock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight">Waiting for Approval</h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Hi <span className="font-bold text-[var(--text-main)]">{currentUser.name}</span>, your
              request to join <span className="font-bold text-[var(--text-main)]">{cls?.name ?? "your class"}</span>{" "}
              has been sent. Your Class Admin or School Owner will approve your account shortly.
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-left text-xs text-[var(--text-secondary)] space-y-1">
            <p className="font-bold text-[var(--text-main)]">Account Details</p>
            <p>Email: {currentUser.email}</p>
            {currentUser.student_id && <p>Student ID: {currentUser.student_id}</p>}
            <p>Status: Pending Admin Approval</p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={logout}
              className="sg-touch w-full rounded-xl border border-[var(--border-card)] text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-subtle)] flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "login") {
      const res = loginWithCredentials(email);
      if (!res.ok) setError(res.error ?? "Unable to sign in.");
    } else {
      if (!name.trim() || !email.trim() || !classCode.trim()) {
        setError("Please enter your full name, email, and class code.");
        return;
      }
      const res = signupWithClassCode({
        name,
        email,
        studentId,
        classCode,
      });
      if (!res.ok) setError(res.error ?? "Unable to sign up.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[var(--bg-page)]">
      <div className="w-full max-w-md space-y-5">
        {/* Splash Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--accent-primary)] text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
            {db.settings.school_name}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Private study hub for students, class admins, and school leadership.
          </p>
        </div>

        {/* Auth Card */}
        <div className="sg-card p-6 sm:p-7 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`sg-touch rounded-lg text-sm font-bold transition-colors ${
                mode === "login"
                  ? "bg-[var(--bg-card)] text-[var(--text-main)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`sg-touch rounded-lg text-sm font-bold transition-colors ${
                mode === "signup"
                  ? "bg-[var(--bg-card)] text-[var(--text-main)] shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Join with Code
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-[var(--status-warning-bg)] text-[var(--status-warning)] px-4 py-3 text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Maya Lin"
                    className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Class Code
                    </label>
                    <input
                      type="text"
                      required
                      value={classCode}
                      onChange={(e) => setClassCode(e.target.value)}
                      placeholder="GALAXY10A"
                      className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold uppercase focus:outline-2 focus:outline-[var(--accent-primary)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Student ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="SG-130"
                      className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)]">
                School Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@schoolgalaxy.edu"
                className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--text-secondary)]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full sg-touch px-3.5 px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
              />
            </div>

            <button
              type="submit"
              className="sg-touch w-full rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              {mode === "login" ? "Sign In" : "Request Class Access"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Demo Mode Quick Switcher */}
        <div className="sg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Demo Accounts (Seed Data)
            </p>
            <span className="text-[11px] font-semibold text-[var(--accent-primary)]">
              Code: GALAXY10A
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => loginAsDemoUser("usr-student-1")}
              className="sg-touch px-3 py-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Maya Lin</p>
                <p className="text-[11px] text-[var(--text-secondary)]">Student (10A)</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => loginAsDemoUser("usr-admin-10a")}
              className="sg-touch px-3 py-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center gap-2.5"
            >
              <UserCheck className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Zara Khan</p>
                <p className="text-[11px] text-[var(--text-secondary)]">Class Admin (10A)</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => loginAsDemoUser("usr-owner")}
              className="sg-touch px-3 py-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-[#2B3FB8] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Aarav Mehta</p>
                <p className="text-[11px] text-[var(--text-secondary)]">Owner (Full School)</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => loginAsDemoUser("usr-student-pending")}
              className="sg-touch px-3 py-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center gap-2.5"
            >
              <KeyRound className="w-4 h-4 text-[#85600A] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Nadia Patel</p>
                <p className="text-[11px] text-[var(--text-secondary)]">Pending Approval</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
