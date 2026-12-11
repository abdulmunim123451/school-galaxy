"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }
    setLoading(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setDone(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass w-full max-w-md p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div
            style={{ background: "rgba(94,225,245,0.14)", color: "var(--accent)" }}
            className="w-11 h-11 rounded-xl flex items-center justify-center"
          >
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold">Set New Password</h1>
            <p className="text-xs text-[var(--muted)]">
              Choose a strong password for your School Galaxy account.
            </p>
          </div>
        </div>

        {done ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/30 text-[var(--success)] p-4 text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              Password updated successfully.
            </div>
            <Link
              href="/"
              className="btn-primary w-full text-sm flex items-center justify-center gap-2"
            >
              Return to School Galaxy
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#FCA5A5]/15 border border-[#FCA5A5]/30 text-[var(--danger)] px-4 py-3 text-xs font-bold">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--muted)]">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="glass-input w-full px-3.5 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--muted)]">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="glass-input w-full px-3.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full text-sm disabled:opacity-60"
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
