"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Bell,
  Check,
  Eye,
  HardDriveDownload,
  LogOut,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { formatBytes } from "@/lib/offlineCache";
import { Avatar } from "@/components/ui/GlassUI";

export function NewsTabScreen() {
  const { db, currentUser, markAnnouncementRead, toggleAnnouncementReaction } =
    useSchool();
  if (!currentUser) return null;

  const list = db.announcements.filter(
    (a) => a.scope === "school" || a.class_id === currentUser.class_id
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-[26px] md:text-[28px] font-bold">News</h1>
        <p className="text-[13px] text-[var(--muted)]">
          School-wide and class announcements. Tap to mark as read.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="glass p-6 text-center text-[14px] text-[var(--muted)]">
          No announcements yet.
        </div>
      ) : (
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

            const priorityColor =
              ann.priority === "urgent"
                ? "text-[var(--danger)]"
                : ann.priority === "important"
                ? "text-[var(--warning)]"
                : "text-[var(--muted)]";

            return (
              <article
                key={ann.id}
                onClick={() => isUnread && void markAnnouncementRead(ann.id)}
                className={`${ann.pinned ? "glass-pinned" : "glass"} p-4 sm:p-5 space-y-2.5 cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isUnread && (
                      <span
                        title="Unread"
                        className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0"
                      />
                    )}
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${priorityColor}`}>
                      {ann.scope} · {ann.priority}
                    </span>
                  </div>
                  <span className="text-[12px] text-[var(--muted)]">
                    {new Date(ann.created_at).toLocaleDateString()}
                  </span>
                </div>

                <h2 className="font-display text-[16px] font-bold">{ann.title}</h2>
                <p className="text-[14px] text-[var(--muted)] leading-relaxed">{ann.body}</p>

                <div className="pt-2.5 border-t border-[var(--divider)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleAnnouncementReaction(ann.id, "Helpful");
                      }}
                      className={`px-3 py-1.5 rounded-[12px] text-[12px] font-bold flex items-center gap-1.5 ${
                        iReactedHelpful
                          ? "bg-[#8B7CFF]/40 text-[var(--text)] border border-[#8B7CFF]"
                          : "glass text-[var(--muted)]"
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Helpful ({helpfulCount})
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleAnnouncementReaction(ann.id, "Noted");
                      }}
                      className={`px-3 py-1.5 rounded-[12px] text-[12px] font-bold flex items-center gap-1.5 ${
                        iReactedNoted
                          ? "bg-[#6EE7B7]/20 text-[var(--success)] border border-[#6EE7B7]/50"
                          : "glass text-[var(--muted)]"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Noted ({notedCount})
                    </button>
                  </div>

                  <span className="text-[12px] text-[var(--muted)] flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    Seen by {ann.read_by.length}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProfileTabScreen() {
  const {
    db,
    currentUser,
    logout,
    setActiveScreen,
    markNotificationRead,
    markAllNotificationsRead,
    requestPushPermission,
    offlineMeta,
    removeFileFromOffline,
    openFileViewer,
  } = useSchool();

  const [pushStatus, setPushStatus] = useState<string | null>(null);

  if (!currentUser) return null;
  const cls = db.classes.find((c) => c.id === currentUser.class_id);
  const myNotifications = (db.notifications ?? []).filter(
    (n) => n.user_id === currentUser.id
  );
  const unreadNotifs = myNotifications.filter((n) => !n.read).length;

  const handleEnablePush = async () => {
    const res = await requestPushPermission();
    setPushStatus(
      res === "granted"
        ? "Permission granted (in-app active)"
        : res === "denied"
        ? "Blocked in browser"
        : res === "unsupported"
        ? "Not supported"
        : "Dismissed"
    );
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="font-display text-[26px] md:text-[28px] font-bold">Profile & Settings</h1>

      <div className="glass p-5 flex items-center gap-4">
        <Avatar name={currentUser.name} size={48} />
        <div className="min-w-0">
          <p className="font-display text-[17px] font-bold truncate">{currentUser.name}</p>
          <p className="text-[12px] text-[var(--muted)] truncate">
            {currentUser.email} · {cls?.name ?? "All Classes"} · {currentUser.role}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="glass p-3 space-y-1">
        <button
          onClick={() => setActiveScreen("progress")}
          className="w-full sg-touch px-3.5 rounded-xl hover:bg-white/5 flex items-center justify-between text-[14px] font-semibold"
        >
          <span className="flex items-center gap-3">
            <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
            My Progress & Badges
          </span>
          <span className="text-xs font-bold text-[var(--accent)]">{currentUser.xp} XP</span>
        </button>

        <button
          onClick={handleEnablePush}
          className="w-full sg-touch px-3.5 rounded-xl hover:bg-white/5 flex items-center justify-between text-[14px] font-semibold"
        >
          <span className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-[var(--accent)]" />
            Push Notifications
          </span>
          <span className="text-xs text-[var(--muted)]">{pushStatus ?? "Enable"}</span>
        </button>

        <button
          onClick={() => void logout()}
          className="w-full sg-touch px-3.5 rounded-xl hover:bg-white/5 text-[var(--danger)] flex items-center gap-3 text-[14px] font-semibold"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Offline Saved Materials */}
      <section className="glass p-5 space-y-3">
        <h2 className="font-display text-[15px] font-bold flex items-center gap-2">
          <HardDriveDownload className="w-4 h-4 text-[var(--success)]" />
          Saved for Offline ({offlineMeta.length})
        </h2>
        {offlineMeta.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">
            Open any study file and tap the offline icon to cache it on this device.
          </p>
        ) : (
          <div className="divide-y divide-[var(--divider)]">
            {offlineMeta.map((m) => (
              <div key={m.fileId} className="py-2.5 flex items-center justify-between gap-2">
                <button
                  onClick={() => openFileViewer(m.fileId)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="text-[14px] font-semibold truncate">{m.title}</p>
                  <p className="text-[12px] text-[var(--muted)]">
                    {formatBytes(m.sizeBytes)} · Cached {new Date(m.cachedAt).toLocaleDateString()}
                  </p>
                </button>
                <button
                  onClick={() => void removeFileFromOffline(m.fileId)}
                  aria-label={`Remove ${m.title} from offline cache`}
                  className="w-9 h-9 rounded-xl glass flex items-center justify-center text-[var(--danger)] shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notifications Inbox */}
      <section className="glass p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[15px] font-bold flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--accent)]" />
            Notifications ({unreadNotifs} unread)
          </h2>
          {unreadNotifs > 0 && (
            <button
              onClick={() => void markAllNotificationsRead()}
              className="text-xs font-bold text-[var(--accent)] hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>
        {myNotifications.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">No notifications yet.</p>
        ) : (
          <div className="space-y-2">
            {myNotifications.map((n) => (
              <button
                key={n.id}
                onClick={() => void markNotificationRead(n.id)}
                className={`w-full p-3 rounded-xl text-left text-[13px] space-y-1 ${
                  n.read ? "glass opacity-70" : "glass-selected font-semibold"
                }`}
              >
                <p>{n.text}</p>
                <p className="text-[11px] text-[var(--muted)]">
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
