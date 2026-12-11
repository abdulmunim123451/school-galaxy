"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  FileCheck,
  Flame,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSchool } from "@/context/SchoolContext";
import { ProgressBar } from "@/components/ui/GlassUI";

export function MyProgressScreen() {
  const { db, currentUser, openFileViewer, getFileProgress } = useSchool();
  const [now] = useState(() => Date.now());

  const subjectStats = useMemo(() => {
    if (!currentUser) return [];
    const subjects = db.subjects
      .filter((s) => s.class_id === currentUser.class_id && !s.hidden)
      .sort((a, b) => a.order - b.order);

    return subjects.map((sub) => {
      const catIds = new Set(
        db.categories.filter((c) => c.subject_id === sub.id).map((c) => c.id)
      );
      const files = db.files.filter(
        (f) => catIds.has(f.category_id) && f.visibility === "visible"
      );
      const completed = files.filter(
        (f) => getFileProgress(f.id)?.status === "completed"
      ).length;
      const pct = files.length ? Math.round((completed / files.length) * 100) : 0;
      return { subject: sub, total: files.length, completed, pct };
    });
  }, [db.subjects, db.categories, db.files, currentUser, getFileProgress]);

  const xpHistory = useMemo(() => {
    if (!currentUser) return [];
    const days: Array<{ day: string; xp: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      const earned = db.progress
        .filter(
          (p) =>
            p.user_id === currentUser.id &&
            p.completed_at &&
            p.completed_at.startsWith(key)
        )
        .reduce((sum, p) => sum + p.xp_awarded, 0);
      days.push({ day: label, xp: earned });
    }
    return days;
  }, [db.progress, currentUser, now]);

  const streakDays = useMemo(() => {
    if (!currentUser) return [];
    const result: Array<{ date: string; active: boolean; label: string }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const hasActivity = db.progress.some(
        (p) =>
          p.user_id === currentUser.id &&
          ((p.completed_at && p.completed_at.startsWith(key)) || p.updated_at.startsWith(key))
      );
      result.push({ date: key, active: hasActivity, label: String(d.getDate()) });
    }
    return result;
  }, [db.progress, currentUser, now]);

  if (!currentUser) return null;

  const withFiles = subjectStats.filter((s) => s.total > 0);
  const strongest = withFiles.length
    ? [...withFiles].sort((a, b) => b.pct - a.pct)[0]
    : null;
  const weakest = withFiles.length
    ? [...withFiles].sort((a, b) => a.pct - b.pct)[0]
    : null;

  const classSubIds = new Set(
    db.subjects.filter((s) => s.class_id === currentUser.class_id).map((s) => s.id)
  );
  const classCatIds = new Set(
    db.categories.filter((c) => classSubIds.has(c.subject_id)).map((c) => c.id)
  );
  const pendingFiles = db.files
    .filter(
      (f) =>
        classCatIds.has(f.category_id) &&
        f.visibility === "visible" &&
        getFileProgress(f.id)?.status !== "completed"
    )
    .sort((a, b) => {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return a.deadline < b.deadline ? -1 : 1;
    })
    .slice(0, 5);

  const earnedBadgeIds = new Set(
    (db.user_badges ?? [])
      .filter((ub) => ub.user_id === currentUser.id)
      .map((ub) => ub.badge_id)
  );

  const renderBadgeIcon = (icon: string) => {
    if (icon === "flame") return <Flame className="w-5 h-5" />;
    if (icon === "clock") return <Clock className="w-5 h-5" />;
    if (icon === "trophy") return <Trophy className="w-5 h-5" />;
    if (icon === "file-check") return <FileCheck className="w-5 h-5" />;
    return <Award className="w-5 h-5" />;
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-[26px] md:text-[28px] font-bold">My Progress</h1>
        <p className="text-[13px] text-[var(--muted)]">
          Level: <span className="font-bold text-[var(--accent)]">{currentUser.level}</span> ·{" "}
          {currentUser.xp} XP · {currentUser.streak}-day streak
        </p>
      </div>

      {strongest && weakest && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="glass p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--success)]">
                Strongest Subject
              </p>
              <p className="font-display text-[17px] font-bold mt-0.5">{strongest.subject.name}</p>
              <p className="text-[12px] text-[var(--muted)]">
                {strongest.completed}/{strongest.total} completed
              </p>
            </div>
            <span className="font-display text-2xl font-bold text-[var(--success)]">
              {strongest.pct}%
            </span>
          </div>

          <div className="glass p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--warning)]">
                Needs Focus
              </p>
              <p className="font-display text-[17px] font-bold mt-0.5">{weakest.subject.name}</p>
              <p className="text-[12px] text-[var(--muted)]">
                {weakest.completed}/{weakest.total} completed
              </p>
            </div>
            <span className="font-display text-2xl font-bold text-[var(--warning)]">
              {weakest.pct}%
            </span>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
            7-Day XP History
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={xpHistory} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#F4F6FF" }} />
                <YAxis tick={{ fontSize: 12, fill: "#F4F6FF" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(23,26,32,0.95)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    color: "#F4F6FF",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="xp"
                  stroke="#5EE1F5"
                  strokeWidth={2.5}
                  fill="rgba(139,124,255,0.35)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
            <Flame className="w-4 h-4 text-[var(--warning)]" />
            14-Day Streak Calendar
          </h2>
          <div className="grid grid-cols-7 gap-2">
            {streakDays.map((d) => (
              <div
                key={d.date}
                title={d.date}
                style={
                  d.active
                    ? { background: "rgba(94,225,245,0.6)", color: "#0B1020" }
                    : undefined
                }
                className={`h-12 rounded-xl flex flex-col items-center justify-center text-xs font-bold ${
                  d.active ? "" : "glass text-[var(--muted)]"
                }`}
              >
                <span>{d.label}</span>
                {d.active && <CheckCircle2 className="w-3.5 h-3.5 mt-0.5" />}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="glass p-5 space-y-4">
        <h2 className="font-display text-[16px] font-bold">Completion by Subject</h2>
        <div className="space-y-3.5">
          {subjectStats.map(({ subject, completed, total, pct }) => (
            <div key={subject.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px] font-semibold">
                <span>{subject.name}</span>
                <span className="text-[12px] text-[var(--muted)]">
                  {completed}/{total} ({pct}%)
                </span>
              </div>
              <ProgressBar percent={pct} />
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold">Badges</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(db.badges ?? []).map((b) => {
              const earned = earnedBadgeIds.has(b.id);
              return (
                <div
                  key={b.id}
                  className={`${earned ? "glass-selected" : "glass opacity-60"} p-3.5 flex items-center gap-3`}
                >
                  <div
                    style={
                      earned
                        ? { background: "var(--gradient-primary)", color: "#0B1020" }
                        : { background: "rgba(255,255,255,0.08)", color: "var(--muted)" }
                    }
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  >
                    {renderBadgeIcon(b.icon)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-xs truncate">{b.name}</p>
                    <p className="text-[11px] text-[var(--muted)] line-clamp-2">{b.rule}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--warning)]" />
            Pending & Overdue
          </h2>
          {pendingFiles.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">Nothing pending.</p>
          ) : (
            <div className="divide-y divide-[var(--divider)]">
              {pendingFiles.map((f) => {
                const overdue = f.deadline && new Date(f.deadline).getTime() < now;
                return (
                  <button
                    key={f.id}
                    onClick={() => openFileViewer(f.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[14px] truncate">{f.title}</p>
                      <p className="text-[12px] text-[var(--muted)]">
                        {f.deadline
                          ? `Due ${new Date(f.deadline).toLocaleDateString()}`
                          : "No deadline"}{" "}
                        · +{f.points} XP
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-[10px] shrink-0 ${
                        overdue
                          ? "bg-[#FCA5A5]/20 text-[var(--danger)]"
                          : "bg-white/10 text-[var(--muted)]"
                      }`}
                    >
                      {overdue ? "Overdue" : "Pending"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
