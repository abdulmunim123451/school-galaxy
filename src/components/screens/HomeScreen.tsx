"use client";

import React, { useState } from "react";
import { Search } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import {
  Avatar,
  DailyGoalRing,
  ProgressBar,
  SubjectOrb,
} from "@/components/ui/GlassUI";

export function HomeScreen() {
  const {
    db,
    leaderboard,
    isSupabaseMode,
    currentUser,
    openSubject,
    openFileViewer,
    setActiveScreen,
    getFileProgress,
  } = useSchool();
  const [search, setSearch] = useState("");
  const [now] = useState(() => Date.now());
  const [todayDate] = useState(() =>
    new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
  );

  if (!currentUser) return null;

  const classId = currentUser.class_id;
  const classSubjects = db.subjects
    .filter((s) => s.class_id === classId && !s.hidden)
    .sort((a, b) => a.order - b.order);
  const subjectIds = new Set(classSubjects.map((s) => s.id));
  const classCategories = db.categories.filter((c) => subjectIds.has(c.subject_id));
  const categoryIds = new Set(classCategories.map((c) => c.id));
  const classFiles = db.files.filter(
    (f) => categoryIds.has(f.category_id) && f.visibility === "visible"
  );

  const today = new Date().toISOString().slice(0, 10);
  const dailyGoal =
    db.daily_goals.find((g) => g.class_id === classId && g.date === today) ??
    db.daily_goals.find((g) => g.class_id === null && g.date === today) ?? {
      target: 2,
    };

  const completedTodayCount = db.progress.filter(
    (p) =>
      p.user_id === currentUser.id &&
      p.status === "completed" &&
      p.completed_at?.startsWith(today)
  ).length;

  const remaining = Math.max(0, dailyGoal.target - completedTodayCount);

  // Class rank
  const classLeaderboard =
    isSupabaseMode && leaderboard.length > 0
      ? leaderboard
          .filter((e) => e.class_id === classId)
          .map((e) => ({ id: e.user_id, name: e.name, xp: e.xp }))
      : db.users
          .filter((u) => u.class_id === classId && u.status === "active")
          .sort((a, b) => b.xp - a.xp)
          .map((u) => ({ id: u.id, name: u.name, xp: u.xp }));

  const classRankIdx = classLeaderboard.findIndex((u) => u.id === currentUser.id);
  const classRank = classRankIdx >= 0 ? classRankIdx + 1 : 1;

  const pinnedAnnouncement = db.announcements.find(
    (a) => a.pinned && (a.scope === "school" || a.class_id === classId)
  );

  const dueSoonFiles = classFiles
    .filter((f) => f.deadline && getFileProgress(f.id)?.status !== "completed")
    .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
    .slice(0, 4);

  const continueFiles = classFiles
    .filter((f) => getFileProgress(f.id)?.status === "opened")
    .slice(0, 3);

  const getSubjectForFile = (categoryId: string) => {
    const cat = db.categories.find((c) => c.id === categoryId);
    return db.subjects.find((s) => s.id === cat?.subject_id);
  };

  const formatDueLabel = (deadlineIso: string) => {
    const diffDays = Math.ceil(
      (new Date(deadlineIso).getTime() - now) / 86400000
    );
    if (diffDays <= 0) return { label: "Today", urgent: true };
    if (diffDays === 1) return { label: "Tomorrow", urgent: true };
    return {
      label: new Date(deadlineIso).toLocaleDateString(undefined, { weekday: "long" }),
      urgent: false,
    };
  };

  const filteredSubjects = search.trim()
    ? classSubjects.filter((s) =>
        s.name.toLowerCase().includes(search.trim().toLowerCase())
      )
    : classSubjects;

  const miniTop3 = classLeaderboard.slice(0, 3);
  const meInTop3 = miniTop3.some((m) => m.id === currentUser.id);
  const meRow = !meInTop3 ? classLeaderboard.find((m) => m.id === currentUser.id) : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-[var(--muted)]">{todayDate}</p>
          <h1 className="font-display text-[26px] md:text-[28px] font-bold leading-tight truncate">
            Hello, {currentUser.name.split(" ")[0]}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center relative w-64">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[var(--muted)] absolute left-3.5 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search books, papers, assignments"
              className="glass-input w-full h-[46px] rounded-[14px] pl-10 pr-4 text-[13px]"
            />
          </div>
          <Avatar name={currentUser.name} size={42} />
        </div>
      </header>

      {/* Main 2-column Desktop / 1-column Mobile Grid */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-4 items-start">
        {/* Left Column */}
        <div className="space-y-3.5 min-w-0">
          {/* Daily Goal Hero Card */}
          <section className="glass-hero p-4 sm:p-5 flex items-center gap-4">
            <DailyGoalRing completed={completedTodayCount} target={dailyGoal.target} />
            <div className="min-w-0 space-y-1">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Daily Goal
              </p>
              <h2 className="font-display text-[17px] sm:text-[18px] font-bold leading-snug">
                {remaining === 0
                  ? "Daily goal completed!"
                  : `${remaining} more ${remaining === 1 ? "assignment" : "assignments"} to go`}
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Finish it to keep your {currentUser.streak}-day streak
              </p>
            </div>
          </section>

          {/* 3 Equal Stat Cards */}
          <section className="grid grid-cols-3 gap-3">
            <button
              onClick={() => setActiveScreen("progress")}
              className="glass glass-interactive p-3.5 text-center space-y-0.5"
            >
              <p className="font-display text-[21px] font-bold text-[var(--text)]">
                {currentUser.xp.toLocaleString()}
              </p>
              <p className="text-[12px] text-[var(--muted)]">XP</p>
            </button>
            <button
              onClick={() => setActiveScreen("progress")}
              className="glass glass-interactive p-3.5 text-center space-y-0.5"
            >
              <p className="font-display text-[21px] font-bold text-[var(--text)]">
                {currentUser.streak} days
              </p>
              <p className="text-[12px] text-[var(--muted)]">Streak</p>
            </button>
            <button
              onClick={() => setActiveScreen("ranking")}
              className="glass glass-interactive p-3.5 text-center space-y-0.5"
            >
              <p className="font-display text-[21px] font-bold text-[var(--text)]">
                #{classRank}
              </p>
              <p className="text-[12px] text-[var(--muted)]">Class rank</p>
            </button>
          </section>

          {/* Desktop: Your Subjects 2-col Grid */}
          <section className="hidden md:block space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-bold">Your subjects</h2>
              <button
                onClick={() => setActiveScreen("library")}
                className="text-xs font-bold text-[var(--accent)] hover:underline"
              >
                Open Library
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              {filteredSubjects.map((sub) => {
                const subCats = db.categories.filter((c) => c.subject_id === sub.id);
                const catIds = new Set(subCats.map((c) => c.id));
                const files = db.files.filter(
                  (f) => catIds.has(f.category_id) && f.visibility === "visible"
                );
                const done = files.filter(
                  (f) => getFileProgress(f.id)?.status === "completed"
                ).length;
                const pct = files.length ? Math.round((done / files.length) * 100) : 0;

                return (
                  <button
                    key={sub.id}
                    onClick={() => openSubject(sub.id)}
                    className="glass glass-interactive p-4 text-left flex items-center gap-3.5"
                  >
                    <SubjectOrb color={sub.color} size={42} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="font-display text-[15px] font-bold truncate">{sub.name}</p>
                      <p className="text-[12px] text-[var(--muted)]">
                        {files.length} files · {pct}%
                      </p>
                      <ProgressBar percent={pct} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Continue Where You Left Off */}
          {continueFiles.length > 0 && (
            <section className="glass p-4 space-y-2.5">
              <h2 className="font-display text-[15px] font-bold">Continue where you left off</h2>
              <div className="divide-y divide-[var(--divider)]">
                {continueFiles.map((file) => {
                  const sub = getSubjectForFile(file.category_id);
                  const prog = getFileProgress(file.id);
                  return (
                    <button
                      key={file.id}
                      onClick={() => openFileViewer(file.id)}
                      className="w-full py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[14px] truncate">{file.title}</p>
                        <p className="text-[12px] text-[var(--muted)] truncate">
                          {sub?.name} · Page {prog?.last_page ?? 1}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[var(--accent)] shrink-0">
                        Continue
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Column (320px desktop, stacked on mobile) */}
        <div className="space-y-3.5 min-w-0">
          {/* Pinned Announcement */}
          {pinnedAnnouncement && (
            <button
              onClick={() => setActiveScreen("news")}
              className="w-full glass-pinned glass-interactive p-4 text-left space-y-1.5"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F9A8D4]">
                PINNED · {pinnedAnnouncement.priority.toUpperCase()}
              </p>
              <h3 className="font-display text-[15px] font-bold line-clamp-2">
                {pinnedAnnouncement.title}
              </h3>
              <p className="text-[13px] text-[var(--muted)] line-clamp-2">
                {pinnedAnnouncement.body}
              </p>
            </button>
          )}

          {/* Due Soon */}
          <section className="glass p-4 space-y-2.5">
            <h2 className="font-display text-[15px] font-bold">Due soon</h2>
            {dueSoonFiles.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)] py-2">
                No pending deadlines.
              </p>
            ) : (
              <div className="divide-y divide-[var(--divider)]">
                {dueSoonFiles.map((file) => {
                  const sub = getSubjectForFile(file.category_id);
                  const due = formatDueLabel(file.deadline!);
                  return (
                    <button
                      key={file.id}
                      onClick={() => openFileViewer(file.id)}
                      className="w-full py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[14px] truncate">{file.title}</p>
                        <p className="text-[12px] text-[var(--muted)] truncate">
                          {sub?.name ?? "Subject"}
                        </p>
                      </div>
                      <span
                        className={`text-[12px] font-bold shrink-0 ${
                          due.urgent ? "text-[var(--warning)]" : "text-[var(--muted)]"
                        }`}
                      >
                        {due.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mini Class Leaderboard (Desktop Right Column) */}
          <section className="hidden md:block glass p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold">Class leaderboard</h2>
              <button
                onClick={() => setActiveScreen("ranking")}
                className="text-xs font-bold text-[var(--accent)] hover:underline"
              >
                See all
              </button>
            </div>
            <div className="space-y-1.5">
              {miniTop3.map((entry, idx) => {
                const isMe = entry.id === currentUser.id;
                return (
                  <div
                    key={entry.id}
                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                      isMe ? "glass-selected" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-4 text-xs font-bold text-[var(--muted)]">{idx + 1}</span>
                      <Avatar name={entry.name} size={28} />
                      <span className="text-[13px] font-semibold truncate">
                        {entry.name} {isMe ? "(you)" : ""}
                      </span>
                    </div>
                    <span className="text-[12px] font-bold text-[var(--accent)] shrink-0">
                      {entry.xp.toLocaleString()} XP
                    </span>
                  </div>
                );
              })}
              {meRow && (
                <div className="p-2.5 rounded-xl flex items-center justify-between gap-2 glass-selected">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 text-xs font-bold text-[var(--accent)]">{classRank}</span>
                    <Avatar name={meRow.name} size={28} />
                    <span className="text-[13px] font-semibold truncate">
                      {meRow.name} (you)
                    </span>
                  </div>
                  <span className="text-[12px] font-bold text-[var(--accent)] shrink-0">
                    {meRow.xp.toLocaleString()} XP
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
