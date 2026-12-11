"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, Flame, Medal, Trophy } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function LeaderboardScreen() {
  const { db, currentUser } = useSchool();
  const [scope, setScope] = useState<"class" | "school">("class");
  const [timeframe, setTimeframe] = useState<"week" | "month" | "all_time">("all_time");

  const ranked = useMemo(() => {
    if (!currentUser) return [];
    const now = Date.now();
    const cutoff =
      timeframe === "week"
        ? now - 7 * 86400000
        : timeframe === "month"
        ? now - 30 * 86400000
        : 0;

    return db.users
      .filter((u) => {
        if (u.status !== "active") return false;
        if (scope === "class") return u.class_id === currentUser.class_id;
        return true;
      })
      .map((u) => {
        const periodXp =
          timeframe === "all_time"
            ? u.xp
            : db.progress
                .filter(
                  (p) =>
                    p.user_id === u.id &&
                    p.completed_at &&
                    new Date(p.completed_at).getTime() >= cutoff
                )
                .reduce((sum, p) => sum + p.xp_awarded, 0);
        return {
          id: u.id,
          name: u.name,
          level: u.level,
          streak: u.streak,
          xp: periodXp,
          class_id: u.class_id,
        };
      })
      .sort((a, b) => b.xp - a.xp || b.streak - a.streak || a.name.localeCompare(b.name));
  }, [db.users, db.progress, currentUser, scope, timeframe]);

  if (!currentUser) return null;

  const myIndex = ranked.findIndex((r) => r.id === currentUser.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : ranked.length;
  const myEntry = ranked[myIndex];
  const nextEntry = myIndex > 0 ? ranked[myIndex - 1] : null;
  const xpToNext = nextEntry && myEntry ? Math.max(1, nextEntry.xp - myEntry.xp + 1) : 0;

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-9 h-9 rounded-xl bg-[#FFF1CC] text-[#85600A] flex items-center justify-center font-extrabold text-sm shrink-0">
          <Trophy className="w-4 h-4" />
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-9 h-9 rounded-xl bg-[#E8ECF4] text-[#3E4759] flex items-center justify-center font-extrabold text-sm shrink-0">
          <Medal className="w-4 h-4" />
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-9 h-9 rounded-xl bg-[#FFE3DC] text-[#A13A1F] flex items-center justify-center font-extrabold text-sm shrink-0">
          <Medal className="w-4 h-4" />
        </span>
      );
    }
    return (
      <span className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center font-extrabold text-sm shrink-0">
        {rank}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Leaderboard</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Friendly competition across your class and school.
        </p>
      </div>

      {/* Segmented Tabs: Class / School & Week / Month / All time */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] sm:w-64">
          <button
            onClick={() => setScope("class")}
            className={`sg-touch rounded-lg text-xs font-bold transition-colors ${
              scope === "class"
                ? "bg-[var(--accent-primary)] text-white"
                : "text-[var(--text-secondary)]"
            }`}
          >
            Class
          </button>
          <button
            onClick={() => setScope("school")}
            className={`sg-touch rounded-lg text-xs font-bold transition-colors ${
              scope === "school"
                ? "bg-[var(--accent-primary)] text-white"
                : "text-[var(--text-secondary)]"
            }`}
          >
            School
          </button>
        </div>

        <div className="grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] sm:w-80">
          {(
            [
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
              { id: "all_time", label: "All time" },
            ] as const
          ).map((tf) => (
            <button
              key={tf.id}
              onClick={() => setTimeframe(tf.id)}
              className={`sg-touch rounded-lg text-xs font-bold transition-colors ${
                timeframe === tf.id
                  ? "bg-[var(--bg-subtle)] text-[var(--text-main)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Blue "Your rank" Card */}
      <section className="rounded-[20px] bg-[#3451F5] text-white p-5 sm:p-6 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-white/80">Your Rank</p>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl sm:text-4xl font-extrabold">#{myRank}</span>
            <span className="text-sm font-bold text-white/90">{myEntry?.xp ?? 0} XP</span>
          </div>
          <p className="text-xs sm:text-sm text-white/85 flex items-center gap-1">
            {nextEntry ? (
              <>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
                {xpToNext} XP needed to pass {nextEntry.name.split(" ")[0]} (#{myRank - 1})
              </>
            ) : (
              "You are leading the board!"
            )}
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
          <Trophy className="w-7 h-7" />
        </div>
      </section>

      {/* Ranked Rows */}
      <section className="space-y-2.5">
        {ranked.map((entry, idx) => {
          const rank = idx + 1;
          const isMe = entry.id === currentUser.id;
          const cls = db.classes.find((c) => c.id === entry.class_id);

          return (
            <div
              key={entry.id}
              className={`sg-card p-4 flex items-center justify-between gap-3 transition-colors ${
                isMe ? "border-2 border-[var(--accent-primary)] bg-[#E3E8FF]/25" : ""
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {getRankBadge(rank)}
                <div className="min-w-0">
                  <p className="font-bold text-sm sm:text-base truncate">
                    {entry.name} {isMe ? "(You)" : ""}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {entry.level}
                    {scope === "school" && cls ? ` • ${cls.name}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#A13A1F]">
                  <Flame className="w-3.5 h-3.5" />
                  {entry.streak}d
                </span>
                <span className="font-extrabold text-sm sm:text-base text-[var(--accent-primary)]">
                  {entry.xp} XP
                </span>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
