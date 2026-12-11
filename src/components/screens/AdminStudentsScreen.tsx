"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Download,
  Search,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function AdminStudentsScreen() {
  const { db, effectiveAdminClassId, sendReminder } = useSchool();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortBy, setSortBy] = useState<"xp" | "completed" | "name" | "last_active">("xp");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [reminderSent, setReminderSent] = useState<string | null>(null);

  const classSubjects = db.subjects.filter((s) => s.class_id === effectiveAdminClassId);
  const subIds = new Set(classSubjects.map((s) => s.id));
  const catIds = new Set(
    db.categories.filter((c) => subIds.has(c.subject_id)).map((c) => c.id)
  );
  const classFiles = db.files.filter(
    (f) => catIds.has(f.category_id) && f.visibility === "visible"
  );

  const rows = useMemo(() => {
    const sevenDaysMs = 7 * 86400000;
    const now = Date.now();
    return db.users
      .filter((u) => u.class_id === effectiveAdminClassId && u.role === "student" && u.status === "active")
      .map((u) => {
        const completed = classFiles.filter((f) =>
          db.progress.some(
            (p) => p.user_id === u.id && p.file_id === f.id && p.status === "completed"
          )
        ).length;
        const pending = Math.max(0, classFiles.length - completed);
        const inactive = now - new Date(u.last_active_at).getTime() > sevenDaysMs;
        return { user: u, completed, pending, inactive };
      })
      .filter((r) => {
        if (filter === "inactive" && !r.inactive) return false;
        if (filter === "active" && r.inactive) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            r.user.name.toLowerCase().includes(q) ||
            (r.user.student_id?.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "xp") return b.user.xp - a.user.xp;
        if (sortBy === "completed") return b.completed - a.completed;
        if (sortBy === "name") return a.user.name.localeCompare(b.user.name);
        return b.user.last_active_at.localeCompare(a.user.last_active_at);
      });
  }, [db.users, db.progress, effectiveAdminClassId, classFiles, filter, query, sortBy]);

  const exportCsv = () => {
    const header = ["Name", "Email", "Student ID", "Completed", "Pending", "XP", "Level", "Last Active"];
    const csvRows = rows.map((r) => [
      `"${r.user.name}"`,
      `"${r.user.email}"`,
      `"${r.user.student_id ?? ""}"`,
      r.completed,
      r.pending,
      r.user.xp,
      `"${r.user.level}"`,
      `"${new Date(r.user.last_active_at).toLocaleDateString()}"`,
    ]);
    const csv = [header.join(","), ...csvRows.map((c) => c.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "class-performance.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedRow = selectedStudentId
    ? rows.find((r) => r.user.id === selectedStudentId)
    : null;

  // Individual Student Detail View
  if (selectedRow) {
    const { user, completed, pending, inactive } = selectedRow;
    const handleRemind = () => {
      sendReminder(
        user.id,
        `Reminder: You have ${pending} pending study items in your class. Complete them to keep your streak!`
      );
      setReminderSent(user.id);
      setTimeout(() => setReminderSent(null), 2500);
    };

    return (
      <div className="space-y-6">
        <button
          onClick={() => setSelectedStudentId(null)}
          className="sg-touch inline-flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-main)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Class Table
        </button>

        <div className="sg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold">{user.name}</h1>
              {inactive && (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)] text-xs font-bold">
                  Inactive
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {user.email} {user.student_id ? `• ${user.student_id}` : ""} • {user.level} •{" "}
              {user.xp} XP
            </p>
          </div>

          <button
            onClick={handleRemind}
            className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-bold flex items-center gap-2 self-start"
          >
            <BellRing className="w-4 h-4" />
            {reminderSent === user.id ? "Reminder Sent!" : "Send Pending Work Reminder"}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="sg-card p-4">
            <p className="text-xs text-[var(--text-secondary)] font-semibold">Completed</p>
            <p className="text-2xl font-extrabold text-[var(--status-success)]">{completed}</p>
          </div>
          <div className="sg-card p-4">
            <p className="text-xs text-[var(--text-secondary)] font-semibold">Pending</p>
            <p className="text-2xl font-extrabold text-[var(--status-warning)]">{pending}</p>
          </div>
          <div className="sg-card p-4">
            <p className="text-xs text-[var(--text-secondary)] font-semibold">Streak</p>
            <p className="text-2xl font-extrabold">{user.streak}d</p>
          </div>
        </div>

        <div className="sg-card p-5 space-y-3">
          <h2 className="font-extrabold text-base">File Progress</h2>
          <div className="space-y-2">
            {classFiles.map((f) => {
              const prog = db.progress.find(
                (p) => p.user_id === user.id && p.file_id === f.id
              );
              const st = prog?.status ?? "not_started";
              return (
                <div
                  key={f.id}
                  className="p-3 rounded-xl border border-[var(--border-card)] flex items-center justify-between gap-3 text-sm"
                >
                  <span className="font-bold truncate">{f.title}</span>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                      st === "completed"
                        ? "bg-[var(--status-success-bg)] text-[var(--status-success)]"
                        : st === "opened"
                        ? "bg-[#E3E8FF] text-[#2B3FB8]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {st === "completed"
                      ? "Completed"
                      : st === "opened"
                      ? `Opened (p.${prog?.last_page ?? 1})`
                      : "Pending"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Class Analytics
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Student Performance
          </h1>
        </div>
        <button
          onClick={exportCsv}
          className="sg-touch px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold flex items-center gap-2 self-start"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Search, Filter, Sort */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student name or ID..."
            className="w-full sg-touch pl-10 pr-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-sm font-medium"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold"
          >
            <option value="all">All Students</option>
            <option value="active">Active (Last 7d)</option>
            <option value="inactive">Inactive (&gt; 7d)</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold"
          >
            <option value="xp">Sort: XP</option>
            <option value="completed">Sort: Completed</option>
            <option value="name">Sort: Name</option>
            <option value="last_active">Sort: Last Active</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="sg-card overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-card)] text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <th className="p-4">Student</th>
              <th className="p-4">Completed</th>
              <th className="p-4">Pending</th>
              <th className="p-4">XP</th>
              <th className="p-4">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-card)] text-sm">
            {rows.map(({ user, completed, pending, inactive }) => (
              <tr
                key={user.id}
                onClick={() => setSelectedStudentId(user.id)}
                className={`cursor-pointer hover:bg-[var(--bg-subtle)] transition-colors ${
                  inactive ? "bg-[var(--status-warning-bg)]/35" : ""
                }`}
              >
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{user.name}</span>
                    {inactive && (
                      <span
                        title="Inactive for more than 7 days"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)] text-[11px] font-bold"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{user.student_id ?? user.level}</p>
                </td>
                <td className="p-4 font-bold text-[var(--status-success)]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    {completed}
                  </span>
                </td>
                <td className="p-4 font-bold text-[var(--status-warning)]">{pending}</td>
                <td className="p-4 font-extrabold text-[var(--accent-primary)]">{user.xp}</td>
                <td className="p-4 text-xs text-[var(--text-secondary)]">
                  {new Date(user.last_active_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
