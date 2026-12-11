"use client";

import React, { useState } from "react";
import {
  Award,
  BarChart3,
  Bell,
  Check,
  Eye,
  HardDriveDownload,
  LogOut,
  Moon,
  Sun,
  ThumbsUp,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function NewsTabScreen() {
  const {
    db,
    currentUser,
    markAnnouncementRead,
    toggleAnnouncementReaction,
  } = useSchool();
  if (!currentUser) return null;

  const list = db.announcements.filter(
    (a) => a.scope === "school" || a.class_id === currentUser.class_id
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Announcements</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          School-wide and class updates. Tap an announcement to mark it as read.
        </p>
      </div>
      <div className="space-y-3">
        {list.map((ann) => {
          const isUnread = !ann.read_by.includes(currentUser.id);
          const reactions = (db.announcement_reactions ?? []).filter(
            (r) => r.announcement_id === ann.id
          );
          const helpfulCount = reactions.filter((r) => r.reaction === "Helpful").length;
          const notedCount = reactions.filter((r) => r.reaction === "Noted").length;
          const iReactedHelpful = reactions.some(
            (r) => r.user_id === currentUser.id && r.reaction === "Helpful"
          );
          const iReactedNoted = reactions.some(
            (r) => r.user_id === currentUser.id && r.reaction === "Noted"
          );

          return (
            <article
              key={ann.id}
              onClick={() => isUnread && markAnnouncementRead(ann.id)}
              className={`sg-card p-5 space-y-3 transition-colors ${
                isUnread ? "border-[var(--accent-primary)]" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isUnread && (
                    <span
                      title="Unread"
                      className="w-2.5 h-2.5 rounded-full bg-[var(--accent-primary)] shrink-0"
                    />
                  )}
                  <span
                    className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
                      ann.priority === "urgent"
                        ? "bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                        : ann.priority === "important"
                        ? "bg-[#E3E8FF] text-[#2B3FB8]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {ann.scope} • {ann.priority}
                  </span>
                </div>
                <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5" />
                  {new Date(ann.created_at).toLocaleDateString()}
                </span>
              </div>

              <h2 className="font-extrabold text-base">{ann.title}</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{ann.body}</p>

              <div className="pt-2 border-t border-[var(--border-card)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAnnouncementReaction(ann.id, "Helpful");
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                      iReactedHelpful
                        ? "bg-[#E3E8FF] text-[#2B3FB8] border-[#2B3FB8]/30"
                        : "border-[var(--border-card)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Helpful ({helpfulCount})
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAnnouncementReaction(ann.id, "Noted");
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                      iReactedNoted
                        ? "bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/30"
                        : "border-[var(--border-card)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Noted ({notedCount})
                  </button>
                </div>

                <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Seen by {ann.read_by.length}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function ProfileTabScreen() {
  const {
    db,
    currentUser,
    darkMode,
    toggleDarkMode,
    logout,
    setActiveScreen,
    markNotificationRead,
    requestPushPermission,
    offlineFileIds,
    openFileViewer,
  } = useSchool();

  const [pushStatus, setPushStatus] = useState<string | null>(null);

  if (!currentUser) return null;
  const cls = db.classes.find((c) => c.id === currentUser.class_id);
  const myNotifications = (db.notifications ?? []).filter(
    (n) => n.user_id === currentUser.id
  );
  const offlineFiles = db.files.filter((f) => offlineFileIds.includes(f.id));

  const handleEnablePush = async () => {
    const res = await requestPushPermission();
    setPushStatus(
      res === "granted"
        ? "Push notifications enabled"
        : res === "denied"
        ? "Blocked by browser settings"
        : res === "unsupported"
        ? "Not supported in this browser"
        : "Permission dismissed"
    );
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Profile & Settings</h1>
      <div className="sg-card p-5 space-y-3">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-primary)] text-white flex items-center justify-center font-extrabold">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="font-extrabold text-lg">{currentUser.name}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {currentUser.email} • {cls?.name ?? "All Classes"} • {currentUser.role}
            </p>
          </div>
        </div>
      </div>

      {/* Settings */}
      <div className="sg-card p-4 space-y-2">
        <button
          onClick={() => setActiveScreen("progress")}
          className="w-full sg-touch px-4 rounded-xl hover:bg-[var(--bg-subtle)] flex items-center justify-between text-sm font-bold"
        >
          <span className="flex items-center gap-2.5">
            <BarChart3 className="w-4 h-4 text-[var(--accent-primary)]" />
            My Progress & Badges
          </span>
          <span className="text-xs text-[var(--accent-primary)]">{currentUser.xp} XP</span>
        </button>

        <button
          onClick={toggleDarkMode}
          className="w-full sg-touch px-4 rounded-xl hover:bg-[var(--bg-subtle)] flex items-center justify-between text-sm font-bold"
        >
          <span className="flex items-center gap-2.5">
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            Appearance
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {darkMode ? "Dark Mode" : "Light Mode"}
          </span>
        </button>

        <button
          onClick={handleEnablePush}
          className="w-full sg-touch px-4 rounded-xl hover:bg-[var(--bg-subtle)] flex items-center justify-between text-sm font-bold"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
            Push Notifications
          </span>
          <span className="text-xs text-[var(--text-secondary)]">
            {pushStatus ?? "Enable"}
          </span>
        </button>

        <button
          onClick={logout}
          className="w-full sg-touch px-4 rounded-xl hover:bg-[var(--status-warning-bg)] text-[var(--status-warning)] flex items-center gap-2.5 text-sm font-bold"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Offline Saved Materials */}
      <section className="sg-card p-5 space-y-3">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <HardDriveDownload className="w-5 h-5 text-[var(--status-success)]" />
          Saved for Offline ({offlineFiles.length})
        </h2>
        {offlineFiles.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Open any study file and tap &ldquo;Offline&rdquo; to save it here.
          </p>
        ) : (
          <div className="space-y-2">
            {offlineFiles.map((f) => (
              <button
                key={f.id}
                onClick={() => openFileViewer(f.id)}
                className="w-full sg-touch p-3 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-left text-sm font-bold flex items-center justify-between"
              >
                <span className="truncate">{f.title}</span>
                <span className="text-xs text-[var(--status-success)] shrink-0">Available Offline</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Notifications Inbox */}
      <section className="sg-card p-5 space-y-3">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <Bell className="w-5 h-5 text-[var(--accent-primary)]" />
          Notifications ({myNotifications.filter((n) => !n.read).length} unread)
        </h2>
        {myNotifications.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No notifications yet.</p>
        ) : (
          <div className="space-y-2">
            {myNotifications.map((n) => (
              <button
                key={n.id}
                onClick={() => markNotificationRead(n.id)}
                className={`w-full p-3 rounded-xl border text-left text-xs space-y-1 ${
                  n.read
                    ? "border-[var(--border-card)] opacity-70"
                    : "border-[var(--accent-primary)] bg-[#E3E8FF]/25 font-semibold"
                }`}
              >
                <p>{n.text}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
