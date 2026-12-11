"use client";

import React from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Flame,
  Pin,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { SUBJECT_COLORS } from "@/types/school";

export function HomeScreen() {
  const { db, currentUser, openFileViewer, setActiveScreen, getFileProgress } = useSchool();
  if (!currentUser) return null;

  const classId = currentUser.class_id;
  const classSubjects = db.subjects.filter((s) => s.class_id === classId && !s.hidden);
  const subjectIds = new Set(classSubjects.map((s) => s.id));
  const classCategories = db.categories.filter((c) => subjectIds.has(c.subject_id));
  const categoryIds = new Set(classCategories.map((c) => c.id));
  const classFiles = db.files.filter(
    (f) => categoryIds.has(f.category_id) && f.visibility === "visible"
  );

  // Daily goal progress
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

  const goalPct = Math.min(100, Math.round((completedTodayCount / dailyGoal.target) * 100));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (goalPct / 100) * circumference;

  // Class rank
  const classmates = db.users
    .filter((u) => u.class_id === classId && u.status === "active")
    .sort((a, b) => b.xp - a.xp);
  const classRank = Math.max(1, classmates.findIndex((u) => u.id === currentUser.id) + 1);

  // Pinned announcement
  const pinnedAnnouncement = db.announcements.find(
    (a) =>
      a.pinned && (a.scope === "school" || a.class_id === classId)
  );

  // Due soon (files with deadline, not yet completed)
  const dueSoonFiles = classFiles
    .filter((f) => {
      if (!f.deadline) return false;
      const prog = getFileProgress(f.id);
      return prog?.status !== "completed";
    })
    .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
    .slice(0, 4);

  // Continue where you left off (opened but not completed)
  const continueFiles = classFiles
    .filter((f) => getFileProgress(f.id)?.status === "opened")
    .slice(0, 3);

  const initials = currentUser.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const getSubjectForFile = (categoryId: string) => {
    const cat = db.categories.find((c) => c.id === categoryId);
    return db.subjects.find((s) => s.id === cat?.subject_id);
  };

  return (
    <div className="space-y-6">
      {/* Greeting with Avatar */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {currentUser.level}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {currentUser.name.split(" ")[0]}
          </h1>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-[var(--accent-primary)] text-white flex items-center justify-center font-extrabold text-base shrink-0">
          {initials}
        </div>
      </div>

      {/* Big Blue Daily Goal Card with Progress Ring */}
      <section className="rounded-[20px] bg-[#3451F5] text-white p-5 sm:p-6 shadow-sm flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Daily Goal
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold">
            Complete {dailyGoal.target} study {dailyGoal.target === 1 ? "item" : "items"} today
          </h2>
          <p className="text-sm text-white/85">
            {completedTodayCount} of {dailyGoal.target} completed today
          </p>
          <button
            onClick={() => setActiveScreen("library")}
            className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold bg-white text-[#3451F5] px-4 py-2 rounded-xl hover:bg-white/90 transition-colors"
          >
            Open Library
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 76 76">
            <circle
              cx="38"
              cy="38"
              r={radius}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="7"
              fill="none"
            />
            <circle
              cx="38"
              cy="38"
              r={radius}
              stroke="#FFFFFF"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <span className="absolute text-sm font-extrabold">{goalPct}%</span>
        </div>
      </section>

      {/* Three Stat Cards: XP, Streak, Class Rank */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="sg-card p-4 flex flex-col gap-1.5">
          <div className="w-9 h-9 rounded-xl bg-[#E3E8FF] text-[#2B3FB8] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Total XP</p>
          <p className="text-xl sm:text-2xl font-extrabold">{currentUser.xp}</p>
        </div>

        <div className="sg-card p-4 flex flex-col gap-1.5">
          <div className="w-9 h-9 rounded-xl bg-[#FFE3DC] text-[#A13A1F] flex items-center justify-center">
            <Flame className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Streak</p>
          <p className="text-xl sm:text-2xl font-extrabold">{currentUser.streak}d</p>
        </div>

        <div className="sg-card p-4 flex flex-col gap-1.5">
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E6] text-[#1B6B3E] flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Class Rank</p>
          <p className="text-xl sm:text-2xl font-extrabold">#{classRank}</p>
        </div>
      </section>

      {/* Pinned Announcement Card (warm cream tint) */}
      {pinnedAnnouncement && (
        <section
          style={{
            backgroundColor: "var(--pinned-bg)",
            borderColor: "var(--pinned-border)",
          }}
          className="rounded-[20px] border p-5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#85600A]">
              <Pin className="w-4 h-4" />
              Pinned Announcement
            </div>
            <button
              onClick={() => setActiveScreen("news")}
              className="text-xs font-bold text-[#85600A] hover:underline"
            >
              View all
            </button>
          </div>
          <h3 className="font-bold text-base text-[var(--text-main)]">
            {pinnedAnnouncement.title}
          </h3>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {pinnedAnnouncement.body}
          </p>
        </section>
      )}

      {/* Due Soon & Continue Where You Left Off */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-[var(--status-warning)]" />
              Due Soon
            </h2>
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              {dueSoonFiles.length} pending
            </span>
          </div>

          {dueSoonFiles.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-4">
              All upcoming assignments are completed.
            </p>
          ) : (
            <div className="space-y-2.5">
              {dueSoonFiles.map((file) => {
                const sub = getSubjectForFile(file.category_id);
                const palette = sub ? SUBJECT_COLORS[sub.color] : SUBJECT_COLORS.mathematics;
                const dueDate = new Date(file.deadline!).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                });
                return (
                  <button
                    key={file.id}
                    onClick={() => openFileViewer(file.id)}
                    className="w-full sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <span
                        style={{ backgroundColor: palette.bg, color: palette.text }}
                        className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                      >
                        {sub?.name ?? "Subject"}
                      </span>
                      <p className="font-bold text-sm truncate">{file.title}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-[var(--status-warning)]">Due {dueDate}</p>
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        +{file.points} XP
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="sg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
              Continue Where You Left Off
            </h2>
          </div>

          {continueFiles.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-4">
              Open any study material in your Library to pick up right where you stopped.
            </p>
          ) : (
            <div className="space-y-2.5">
              {continueFiles.map((file) => {
                const prog = getFileProgress(file.id);
                const sub = getSubjectForFile(file.category_id);
                return (
                  <button
                    key={file.id}
                    onClick={() => openFileViewer(file.id)}
                    className="w-full sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-secondary)]">
                        {sub?.name} • Page {prog?.last_page ?? 1}
                      </p>
                      <p className="font-bold text-sm truncate">{file.title}</p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-[#E3E8FF] text-[#2B3FB8] text-xs font-bold shrink-0">
                      Resume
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
