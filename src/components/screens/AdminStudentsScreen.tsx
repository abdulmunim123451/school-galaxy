"use client";

import React, { useMemo, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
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
  const [now] = useState(() => Date.now());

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
    return db.users
      .filter(
        (u) =>
          u.class_id === effectiveAdminClassId &&
          u.role === "student" &&
          u.status === "active"
      )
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
  }, [db.users, db.progress, effectiveAdminClassId, classFiles, filter, query, sortBy, now]);

  const exportCsv = () => {
    const header = [
      "Name",
      "Email",
      "Student ID",
      "Completed",
      "Pending",
      "XP",
      "Level",
      "Last Active",
    ];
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

  if (selectedRow) {
    const { user, completed, pending, inactive } = selectedRow;
    const handleRemind = async () => {
      await sendReminder(
        user.id,
        `Reminder: You have ${pending} pending study items in your class.`
      );
      setReminderSent(user.id);
      setTimeout(() => setReminderSent(null), 2500);
    };

    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelectedStudentId(null)}
          className="glass w-10 h-10 rounded-[12px] flex items-center justify-center"
          aria-label="Back to Class Table"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="glass p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold">{user.name}</h1>
              {inactive && (
                <span className="text-[11px] font-bold text-[var(--warning)]">Inactive</span>
              )}
            </div>
            <p className="text-[12px] text-[var(--muted)] mt-1">
              {user.email} {user.student_id ? `· ${user.student_id}` : ""} · {user.level} ·{" "}
              {user.xp} XP
            </p>
          </div>

          <button
            onClick={handleRemind}
            className="btn-primary px-4 text-xs flex items-center gap-2 self-start"
          >
            <BellRing className="w-4 h-4" />
            {reminderSent === user.id ? "Reminder Sent!" : "Send Pending Reminder"}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="glass p-4 text-center">
            <p className="font-display text-[21px] font-bold text-[var(--success)]">{completed}</p>
            <p className="text-[12px] text-[var(--muted)]">Completed</p>
          </div>
          <div className="glass p-4 text-center">
            <p className="font-display text-[21px] font-bold text-[var(--warning)]">{pending}</p>
            <p className="text-[12px] text-[var(--muted)]">Pending</p>
          </div>
          <div className="glass p-4 text-center">
            <p className="font-display text-[21px] font-bold">{user.streak}d</p>
            <p className="text-[12px] text-[var(--muted)]">Streak</p>
          </div>
        </div>

        <div className="glass p-5 space-y-2.5">
          <h2 className="font-display text-[16px] font-bold">File Progress</h2>
          <div className="divide-y divide-[var(--divider)]">
            {classFiles.map((f) => {
              const prog = db.progress.find(
                (p) => p.user_id === user.id && p.file_id === f.id
              );
              const st = prog?.status ?? "not_started";
              return (
                <div
                  key={f.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-[13px]"
                >
                  <span className="font-semibold truncate">{f.title}</span>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      st === "completed"
                        ? "text-[var(--success)]"
                        : st === "opened"
                        ? "text-[var(--accent)]"
                        : "text-[var(--muted)]"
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
            Class Analytics
          </p>
          <h1 className="font-display text-[26px] md:text-[28px] font-bold">
            Student Performance
          </h1>
        </div>
        <button
          onClick={exportCsv}
          className="btn-secondary px-4 text-xs flex items-center gap-2 self-start"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Search, Filter, Sort */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student name or ID..."
            className="glass-input w-full h-[46px] rounded-[14px] pl-10 pr-4 text-[13px]"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="glass-input px-3 text-xs font-bold"
          >
            <option value="all">All Students</option>
            <option value="active">Active (7d)</option>
            <option value="inactive">Inactive (&gt;7d)</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="glass-input px-3 text-xs font-bold"
          >
            <option value="xp">Sort: XP</option>
            <option value="completed">Sort: Completed</option>
            <option value="name">Sort: Name</option>
            <option value="last_active">Sort: Last Active</option>
          </select>
        </div>
      </div>

      {/* Glass Table */}
      <div className="glass overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--divider)] text-[12px] font-bold text-[var(--muted)]">
              <th className="p-4">Student</th>
              <th className="p-4">Completed</th>
              <th className="p-4">Pending</th>
              <th className="p-4">XP</th>
              <th className="p-4">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--divider)] text-[13px]">
            {rows.map(({ user, completed, pending, inactive }) => (
              <tr
                key={user.id}
                onClick={() => setSelectedStudentId(user.id)}
                className="cursor-pointer hover:bg-white/5 transition-colors"
              >
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    {inactive && (
                      <span className="text-[11px] font-bold text-[var(--warning)]">
                        Inactive ·
                      </span>
                    )}
                    <span className="font-semibold">{user.name}</span>
                  </div>
                  <p className="text-[12px] text-[var(--muted)]">
                    {user.student_id ?? user.level}
                  </p>
                </td>
                <td className="p-4 font-bold text-[var(--success)]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    {completed}
                  </span>
                </td>
                <td className="p-4 font-bold text-[var(--warning)]">{pending}</td>
                <td className="p-4 font-display font-bold text-[var(--accent)]">{user.xp}</td>
                <td className="p-4 text-[12px] text-[var(--muted)]">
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
