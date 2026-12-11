"use client";

import React, { useMemo } from "react";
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
import { SUBJECT_COLORS } from "@/types/school";

export function MyProgressScreen() {
  const { db, currentUser, openFileViewer, getFileProgress } = useSchool();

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
      return {
        subject: sub,
        total: files.length,
        completed,
        pct,
      };
    });
  }, [db.subjects, db.categories, db.files, currentUser, getFileProgress]);

  const xpHistory = useMemo(() => {
    if (!currentUser) return [];
    const days: Array<{ day: string; xp: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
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
  }, [db.progress, currentUser]);

  const streakDays = useMemo(() => {
    if (!currentUser) return [];
    const result: Array<{ date: string; active: boolean; label: string }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const hasActivity = db.progress.some(
        (p) => p.user_id === currentUser.id && p.updated_at.startsWith(key)
      );
      result.push({
        date: key,
        active: hasActivity || i < currentUser.streak,
        label: String(d.getDate()),
      });
    }
    return result;
  }, [db.progress, currentUser]);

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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">My Progress</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Level: <span className="font-bold text-[var(--accent-primary)]">{currentUser.level}</span>{" "}
          • {currentUser.xp} XP • {currentUser.streak}-day streak
        </p>
      </div>

      {/* Strongest & Weakest Subject */}
      {strongest && weakest && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sg-card p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--status-success)]">
                Strongest Subject
              </p>
              <p className="font-extrabold text-lg mt-0.5">{strongest.subject.name}</p>
              <p className="text-xs text-[var(--text-secondary)]">
                {strongest.completed}/{strongest.total} completed
              </p>
            </div>
            <span className="text-2xl font-extrabold text-[var(--status-success)]">
              {strongest.pct}%
            </span>
          </div>

          <div className="sg-card p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--status-warning)]">
                Needs Focus
              </p>
              <p className="font-extrabold text-lg mt-0.5">{weakest.subject.name}</p>
              <p className="text-xs text-[var(--text-secondary)]">
                {weakest.completed}/{weakest.total} completed
              </p>
            </div>
            <span className="text-2xl font-extrabold text-[var(--status-warning)]">
              {weakest.pct}%
            </span>
          </div>
        </section>
      )}

      {/* XP History Chart (Recharts) & Streak Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[var(--accent-primary)]" />
              7-Day XP History
            </h2>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={xpHistory} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-card)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                <YAxis tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="xp"
                  stroke="#3451F5"
                  strokeWidth={2.5}
                  fill="#E3E8FF"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#A13A1F]" />
            14-Day Streak Calendar
          </h2>
          <div className="grid grid-cols-7 gap-2">
            {streakDays.map((d) => (
              <div
                key={d.date}
                title={d.date}
                className={`h-12 rounded-xl flex flex-col items-center justify-center text-xs font-bold border ${
                  d.active
                    ? "bg-[#DDF5E6] border-[#1B6B3E]/30 text-[#1B6B3E]"
                    : "bg-[var(--bg-subtle)] border-[var(--border-card)] text-[var(--text-secondary)]"
                }`}
              >
                <span>{d.label}</span>
                {d.active && <CheckCircle2 className="w-3.5 h-3.5 mt-0.5" />}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Subject Completion Breakdown */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base">Completion by Subject</h2>
        <div className="space-y-3.5">
          {subjectStats.map(({ subject, completed, total, pct }) => {
            const palette = SUBJECT_COLORS[subject.color] ?? SUBJECT_COLORS.mathematics;
            return (
              <div key={subject.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{subject.name}</span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {completed}/{total} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    style={{ width: `${pct}%`, backgroundColor: palette.text }}
                    className="h-full rounded-full transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges & Pending/Overdue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">Badges</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(db.badges ?? []).map((b) => {
              const earned = earnedBadgeIds.has(b.id);
              return (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                    earned
                      ? "bg-[#E3E8FF]/40 border-[var(--accent-primary)]/30"
                      : "bg-[var(--bg-subtle)] border-[var(--border-card)] opacity-60"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      earned
                        ? "bg-[var(--accent-primary)] text-white"
                        : "bg-[var(--bg-card)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {renderBadgeIcon(b.icon)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-xs truncate">{b.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                      {b.rule}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-[var(--status-warning)]" />
            Pending & Overdue
          </h2>
          {pendingFiles.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">Nothing pending!</p>
          ) : (
            <div className="space-y-2.5">
              {pendingFiles.map((f) => {
                const overdue = f.deadline && new Date(f.deadline).getTime() < Date.now();
                return (
                  <button
                    key={f.id}
                    onClick={() => openFileViewer(f.id)}
                    className="w-full sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{f.title}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {f.deadline
                          ? `Due ${new Date(f.deadline).toLocaleDateString()}`
                          : "No deadline"}{" "}
                        • +{f.points} XP
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                        overdue
                          ? "bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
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
