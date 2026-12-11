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
import { formatBytes } from "@/lib/offlineCache";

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

  const recordedBytes = db.files.reduce((sum, f) => sum + (f.file_size ?? 0), 0);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
          School-Wide Intelligence
        </p>
        <h1 className="font-display text-[26px] md:text-[28px] font-bold">
          Analytics & Audit Log
        </h1>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass p-4 space-y-0.5">
          <p className="text-[12px] text-[var(--muted)]">Total Classes</p>
          <p className="font-display text-[22px] font-bold">{db.classes.length}</p>
        </div>
        <div className="glass p-4 space-y-0.5">
          <p className="text-[12px] text-[var(--muted)]">Active Members</p>
          <p className="font-display text-[22px] font-bold">
            {db.users.filter((u) => u.status === "active").length}
          </p>
        </div>
        <div className="glass p-4 space-y-0.5">
          <p className="text-[12px] text-[var(--muted)]">Study Files</p>
          <p className="font-display text-[22px] font-bold">{db.files.length}</p>
        </div>
        <div className="glass p-4 space-y-0.5">
          <p className="text-[12px] text-[var(--muted)] flex items-center gap-1">
            <HardDrive className="w-3.5 h-3.5" />
            Storage Recorded
          </p>
          <p className="font-display text-[22px] font-bold text-[var(--accent)]">
            {formatBytes(recordedBytes)}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
            Class Comparison (Total XP)
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classComparison} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#F4F6FF" }} />
                <YAxis tick={{ fontSize: 12, fill: "#F4F6FF" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(23,26,32,0.95)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    borderRadius: 12,
                    color: "#F4F6FF",
                  }}
                />
                <Bar dataKey="xp" fill="#5EE1F5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass p-5 space-y-4">
          <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--accent)]" />
            Most-Used Subjects
          </h2>
          <div className="divide-y divide-[var(--divider)]">
            {subjectUsage.map((sub) => (
              <div key={sub.name} className="py-2.5 flex items-center justify-between text-[13px]">
                <span className="font-semibold">{sub.name}</span>
                <span className="px-3 py-1 rounded-[10px] bg-white/10 text-xs font-bold text-[var(--accent)]">
                  {sub.activity} interactions
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="glass p-5 space-y-3">
        <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[var(--warning)]" />
          Top Students & XP Adjustment
        </h2>
        <div className="divide-y divide-[var(--divider)]">
          {topStudents.map((st, idx) => {
            const cls = db.classes.find((c) => c.id === st.class_id);
            return (
              <div
                key={st.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-xs font-bold text-[var(--muted)]">#{idx + 1}</span>
                  <div className="min-w-0">
                    <p className="font-semibold text-[14px] truncate">{st.name}</p>
                    <p className="text-[12px] text-[var(--muted)] truncate">
                      {cls?.name ?? "Class"} · {st.level}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-display text-[14px] font-bold text-[var(--accent)] mr-1">
                    {st.xp} XP
                  </span>
                  <button
                    onClick={() => void adjustStudentXp(st.id, -50)}
                    aria-label={`Remove 50 XP from ${st.name}`}
                    className="btn-secondary px-2.5 min-h-[36px] text-xs flex items-center gap-1"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    50
                  </button>
                  <button
                    onClick={() => void adjustStudentXp(st.id, 50)}
                    aria-label={`Add 50 XP to ${st.name}`}
                    className="btn-secondary px-2.5 min-h-[36px] text-xs flex items-center gap-1"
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

      <section className="glass p-5 space-y-3">
        <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--accent)]" />
          Audit Log ({db.audit_log.length})
        </h2>
        <div className="divide-y divide-[var(--divider)] max-h-80 overflow-y-auto pr-1">
          {db.audit_log.map((entry) => (
            <div
              key={entry.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
            >
              <div className="flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span>
                  <span className="font-bold">{entry.user_name}</span>{" "}
                  {entry.action.toLowerCase()} <span className="font-bold">{entry.target}</span>
                </span>
              </div>
              <span className="text-[var(--muted)] shrink-0">
                {new Date(entry.time).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
