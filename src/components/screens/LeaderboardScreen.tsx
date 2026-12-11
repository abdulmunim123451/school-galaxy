"use client";

import React, { useMemo, useState } from "react";
import { useSchool } from "@/context/SchoolContext";
import { Avatar } from "@/components/ui/GlassUI";

export function LeaderboardScreen() {
  const { db, leaderboard, isSupabaseMode, currentUser } = useSchool();
  const [scope, setScope] = useState<"class" | "school">("class");
  const [timeframe, setTimeframe] = useState<"week" | "month" | "all_time">("all_time");
  const [now] = useState(() => Date.now());

  const ranked = useMemo(() => {
    if (!currentUser) return [];

    if (isSupabaseMode && leaderboard.length > 0 && timeframe === "all_time") {
      return leaderboard
        .filter((e) => (scope === "class" ? e.class_id === currentUser.class_id : true))
        .map((e) => ({
          id: e.user_id,
          name: e.name,
          level: e.level,
          streak: e.streak,
          xp: e.xp,
          class_id: e.class_id,
        }))
        .sort((a, b) => b.xp - a.xp || b.streak - a.streak || a.name.localeCompare(b.name));
    }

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
  }, [db.users, db.progress, leaderboard, isSupabaseMode, currentUser, scope, timeframe, now]);

  if (!currentUser) return null;

  const myIndex = ranked.findIndex((r) => r.id === currentUser.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : Math.max(1, ranked.length);
  const myEntry = ranked[myIndex];
  const nextEntry = myIndex > 0 ? ranked[myIndex - 1] : null;
  const xpToNext = nextEntry && myEntry ? Math.max(1, nextEntry.xp - myEntry.xp) : 0;

  const renderRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span
          style={{ background: "#FCD34D", color: "#0B1020" }}
          className="w-[26px] h-[26px] rounded-full flex items-center justify-center font-display text-xs font-bold shrink-0"
        >
          1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span
          style={{ background: "#CBD5E1", color: "#0B1020" }}
          className="w-[26px] h-[26px] rounded-full flex items-center justify-center font-display text-xs font-bold shrink-0"
        >
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span
          style={{ background: "#E0A070", color: "#0B1020" }}
          className="w-[26px] h-[26px] rounded-full flex items-center justify-center font-display text-xs font-bold shrink-0"
        >
          3
        </span>
      );
    }
    return (
      <span className="w-[26px] h-[26px] flex items-center justify-center font-display text-[13px] font-bold text-[var(--muted)] shrink-0">
        {rank}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-[26px] md:text-[28px] font-bold">Leaderboard</h1>

      {/* Glass Segmented Control */}
      <div className="glass p-1.5 grid grid-cols-4 gap-1">
        {(
          [
            { label: "Class", active: scope === "class", onClick: () => setScope("class") },
            { label: "School", active: scope === "school", onClick: () => setScope("school") },
            { label: "Week", active: timeframe === "week", onClick: () => setTimeframe("week") },
            {
              label: "All time",
              active: timeframe === "all_time",
              onClick: () => setTimeframe("all_time"),
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.label}
            onClick={tab.onClick}
            style={
              tab.active
                ? { background: "rgba(139,124,255,0.5)", color: "#F4F6FF" }
                : undefined
            }
            className={`sg-touch rounded-xl text-[12px] sm:text-[13px] font-bold transition-colors ${
              tab.active ? "" : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* YOUR RANK Hero Card */}
      <section className="glass-hero p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
            Your Rank
          </p>
          <p className="font-display text-[34px] font-bold leading-none mt-1">#{myRank}</p>
        </div>
        <div className="text-right space-y-0.5">
          <p className="font-display text-[15px] font-bold text-[var(--text)]">
            {(myEntry?.xp ?? 0).toLocaleString()} XP
          </p>
          <p className="text-[12px] text-[var(--muted)]">
            {nextEntry
              ? `${xpToNext.toLocaleString()} XP to reach #${myRank - 1}`
              : "Leading the board"}
          </p>
        </div>
      </section>

      {/* Ranked Rows */}
      <section className="space-y-2.5">
        {ranked.map((entry, idx) => {
          const rank = idx + 1;
          const isMe = entry.id === currentUser.id;
          return (
            <div
              key={entry.id}
              className={`${
                isMe ? "glass-selected" : "glass"
              } px-4 py-3 flex items-center justify-between gap-3`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {renderRankBadge(rank)}
                <Avatar name={entry.name} size={34} />
                <span className="font-semibold text-[14px] truncate">
                  {entry.name} {isMe ? "(you)" : ""}
                </span>
              </div>
              <span className="font-display text-[14px] font-bold text-[var(--accent)] shrink-0">
                {entry.xp.toLocaleString()} XP
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}
