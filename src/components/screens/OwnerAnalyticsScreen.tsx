"use client";

import React, { useMemo } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  HardDrive,
  History,
  Minus,
  Plus,
  Trophy,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useSchool } from "@/context/SchoolContext";

export function OwnerAnalyticsScreen() {
  const { db, adjustStudentXp } = useSchool();

  const classComparison = useMemo(
    () =>
      db.classes.map((cls) => {
        const members = db.users.filter(
          (u) => u.class_id === cls.id && u.status === "active"
        );
        const totalXp = members.reduce((sum, u) => sum + u.xp, 0);
        return {
          name: cls.name.replace("Grade ", "G"),
          xp: totalXp,
          students: members.length,
        };
      }),
    [db.classes, db.users]
  );

  const topStudents = useMemo(
    () =>
      db.users
        .filter((u) => u.status === "active" && u.role !== "owner")
        .sort((a, b) => b.xp - a.xp)
        .slice(0, 6),
    [db.users]
  );

  const subjectUsage = useMemo(() => {
    const counts = new Map<string, number>();
    db.subjects.forEach((sub) => {
      const catIds = new Set(
        db.categories.filter((c) => c.subject_id === sub.id).map((c) => c.id)
      );
      const fileIds = new Set(
        db.files.filter((f) => catIds.has(f.category_id)).map((f) => f.id)
      );
      const hits = db.progress.filter((p) => fileIds.has(p.file_id)).length;
      counts.set(sub.name, (counts.get(sub.name) ?? 0) + hits);
    });
    return Array.from(counts.entries())
      .map(([name, activity]) => ({ name, activity }))
      .sort((a, b) => b.activity - a.activity)
      .slice(0, 6);
  }, [db.subjects, db.categories, db.files, db.progress]);

  // Estimate storage usage (demo indicator + real file count)
  const totalFiles = db.files.length + (db.submissions ?? []).length;
  const estStorageMb = (totalFiles * 1.4).toFixed(1);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
          School-Wide Intelligence
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Analytics & Audit Log
        </h1>
      </div>

      {/* Top KPIs */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Total Classes</p>
          <p className="text-2xl font-extrabold">{db.classes.length}</p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Active Members</p>
          <p className="text-2xl font-extrabold">
            {db.users.filter((u) => u.status === "active").length}
          </p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Total Study Files</p>
          <p className="text-2xl font-extrabold">{db.files.length}</p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
            <HardDrive className="w-3.5 h-3.5" />
            Storage Used
          </p>
          <p className="text-2xl font-extrabold">{estStorageMb} MB</p>
        </div>
      </section>

      {/* Class Comparison Chart & Most-Used Subjects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--accent-primary)]" />
            Class Comparison (Total XP)
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classComparison} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-card)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                <YAxis tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                <Tooltip />
                <Bar dataKey="xp" fill="#3451F5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
            Most-Used Subjects
          </h2>
          <div className="space-y-3">
            {subjectUsage.map((sub) => (
              <div key={sub.name} className="flex items-center justify-between text-sm">
                <span className="font-bold">{sub.name}</span>
                <span className="px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-xs font-bold">
                  {sub.activity} interactions
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Top Students & Owner XP Adjustment */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#85600A]" />
          Top Students & XP Adjustment
        </h2>
        <div className="space-y-2.5">
          {topStudents.map((st, idx) => {
            const cls = db.classes.find((c) => c.id === st.class_id);
            return (
              <div
                key={st.id}
                className="p-3.5 rounded-2xl border border-[var(--border-card)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center font-extrabold text-xs">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{st.name}</p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {cls?.name ?? "Class"} • {st.level}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-extrabold text-sm text-[var(--accent-primary)] mr-2">
                    {st.xp} XP
                  </span>
                  <button
                    onClick={() => adjustStudentXp(st.id, -50)}
                    aria-label={`Remove 50 XP from ${st.name}`}
                    className="sg-touch px-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--status-warning-bg)] text-xs font-bold flex items-center gap-1"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    50
                  </button>
                  <button
                    onClick={() => adjustStudentXp(st.id, 50)}
                    aria-label={`Add 50 XP to ${st.name}`}
                    className="sg-touch px-2.5 rounded-xl border border-[var(--border-card)] hover:bg-[var(--status-success-bg)] text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    50
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Audit Log */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <History className="w-5 h-5 text-[var(--accent-primary)]" />
          Audit Log ({db.audit_log.length})
        </h2>
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {db.audit_log.map((entry) => (
            <div
              key={entry.id}
              className="p-3 rounded-xl border border-[var(--border-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div className="flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                <span>
                  <span className="font-bold">{entry.user_name}</span> {entry.action.toLowerCase()}{" "}
                  <span className="font-bold">{entry.target}</span>
                </span>
              </div>
              <span className="text-[var(--text-secondary)] shrink-0">
                {new Date(entry.time).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
