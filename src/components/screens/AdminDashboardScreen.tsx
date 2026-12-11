"use client";

import React, { useState } from "react";
import { Check, Megaphone, Plus, Target, Upload, X } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AnnouncementPriority } from "@/types/school";
import { Avatar } from "@/components/ui/GlassUI";

export function AdminDashboardScreen() {
  const {
    db,
    currentUser,
    effectiveAdminClassId,
    setActiveScreen,
    approveStudent,
    rejectOrBanStudent,
    postAnnouncement,
    setDailyGoal,
  } = useSchool();

  const [showAnnounceModal, setShowAnnounceModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("normal");
  const [annPinned, setAnnPinned] = useState(false);
  const [goalInput, setGoalInput] = useState("2");
  const [goalSaved, setGoalSaved] = useState(false);
  const [now] = useState(() => Date.now());

  const cls = db.classes.find((c) => c.id === effectiveAdminClassId);
  const classStudents = db.users.filter(
    (u) => u.class_id === effectiveAdminClassId && u.role === "student"
  );
  const activeStudents = classStudents.filter((u) => u.status === "active");
  const pendingStudents = classStudents.filter((u) => u.status === "pending");
  const inactiveCount = activeStudents.filter(
    (u) => now - new Date(u.last_active_at).getTime() > 7 * 86400000
  ).length;

  const classSubjects = db.subjects.filter((s) => s.class_id === effectiveAdminClassId);
  const subjectIds = new Set(classSubjects.map((s) => s.id));
  const categoryIds = new Set(
    db.categories.filter((c) => subjectIds.has(c.subject_id)).map((c) => c.id)
  );
  const classFiles = db.files.filter((f) => categoryIds.has(f.category_id));

  const totalPossible = activeStudents.length * classFiles.length;
  const totalCompleted = db.progress.filter(
    (p) =>
      p.status === "completed" &&
      activeStudents.some((s) => s.id === p.user_id) &&
      classFiles.some((f) => f.id === p.file_id)
  ).length;
  const avgCompletion = totalPossible ? Math.round((totalCompleted / totalPossible) * 100) : 0;

  // Weekly bars M T W T F S S
  const dayLetters = ["M", "T", "W", "T", "F", "S", "S"];
  const todayDayIdx = (new Date(now).getDay() + 6) % 7;

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim() || !effectiveAdminClassId) return;
    await postAnnouncement({
      scope: "class",
      class_id: effectiveAdminClassId,
      title: annTitle.trim(),
      body: annBody.trim(),
      priority: annPriority,
      pinned: annPinned,
    });
    setAnnTitle("");
    setAnnBody("");
    setAnnPinned(false);
    setShowAnnounceModal(false);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, parseInt(goalInput, 10) || 2);
    await setDailyGoal(effectiveAdminClassId, num);
    setGoalSaved(true);
    setTimeout(() => {
      setGoalSaved(false);
      setShowGoalModal(false);
    }, 1000);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
            Class Admin
          </p>
          <h1 className="font-display text-[26px] md:text-[28px] font-bold truncate">
            {cls?.name ?? "Class Overview"}
          </h1>
        </div>
        <Avatar name={currentUser?.name ?? "Admin"} size={42} />
      </header>

      {/* Weekly Completion Glass Card */}
      <section className="glass p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Completion This Week
            </p>
            <p className="font-display text-[28px] font-bold leading-tight mt-1">
              {avgCompletion}%
            </p>
          </div>
          <span
            style={{ color: "#6EE7B7", background: "rgba(110,231,183,0.16)" }}
            className="px-2.5 py-1 rounded-[10px] text-[12px] font-bold"
          >
            +4%
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-16 pt-2">
          {dayLetters.map((letter, idx) => {
            const isHighlighted = idx === todayDayIdx;
            const heights = [45, 58, 52, 85, 62, 38, 42];
            const barH = isHighlighted ? Math.max(60, avgCompletion || 75) : heights[idx];
            return (
              <div key={`${letter}-${idx}`} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  style={{
                    height: `${barH}%`,
                    background: isHighlighted
                      ? "linear-gradient(180deg, #5EE1F5, #8B7CFF)"
                      : "rgba(255,255,255,0.28)",
                  }}
                  className="w-full max-w-[34px] rounded-md transition-all"
                />
                <span className="text-[11px] font-bold text-[var(--muted)]">{letter}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Three Stat Cards */}
      <section className="grid grid-cols-3 gap-3">
        <div className="glass p-4 text-center space-y-0.5">
          <p className="font-display text-[21px] font-bold">{activeStudents.length}</p>
          <p className="text-[12px] text-[var(--muted)]">Students</p>
        </div>
        <div className="glass p-4 text-center space-y-0.5">
          <p
            className={`font-display text-[21px] font-bold ${
              pendingStudents.length > 0 ? "text-[var(--warning)]" : ""
            }`}
          >
            {pendingStudents.length}
          </p>
          <p className="text-[12px] text-[var(--muted)]">Requests</p>
        </div>
        <div className="glass p-4 text-center space-y-0.5">
          <p
            className={`font-display text-[21px] font-bold ${
              inactiveCount > 0 ? "text-[var(--warning)]" : ""
            }`}
          >
            {inactiveCount}
          </p>
          <p className="text-[12px] text-[var(--muted)]">Inactive</p>
        </div>
      </section>

      {/* Four Quick-Action Glass Cards */}
      <section className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
        {[
          {
            label: "Subject",
            icon: <Plus className="w-5 h-5" />,
            onClick: () => setActiveScreen("admin_subjects"),
          },
          {
            label: "Upload",
            icon: <Upload className="w-5 h-5" />,
            onClick: () => setActiveScreen("admin_subjects"),
          },
          {
            label: "Announce",
            icon: <Megaphone className="w-5 h-5" />,
            onClick: () => setShowAnnounceModal(true),
          },
          {
            label: "Goal",
            icon: <Target className="w-5 h-5" />,
            onClick: () => setShowGoalModal(true),
          },
        ].map((item) => (
          <button
            key={item.label}
            onClick={item.onClick}
            className="glass glass-interactive p-3 flex flex-col items-center justify-center gap-2"
          >
            <div
              style={{ background: "rgba(94,225,245,0.14)", color: "var(--accent)" }}
              className="w-10 h-10 rounded-[12px] flex items-center justify-center"
            >
              {item.icon}
            </div>
            <span className="text-[12px] font-semibold text-[var(--text)]">{item.label}</span>
          </button>
        ))}
      </section>

      {/* Join Requests */}
      <section className="glass p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[16px] font-bold">Join requests</h2>
          {cls && (
            <span className="text-[12px] text-[var(--muted)]">
              Code: <span className="font-bold text-[var(--accent)]">{cls.code}</span>
            </span>
          )}
        </div>

        {pendingStudents.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)] py-2">
            No pending join requests right now.
          </p>
        ) : (
          <div className="divide-y divide-[var(--divider)]">
            {pendingStudents.map((student) => (
              <div
                key={student.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={student.name} size={36} />
                  <div className="min-w-0">
                    <p className="font-semibold text-[14px] truncate">{student.name}</p>
                    <p className="text-[12px] text-[var(--muted)] truncate">
                      Requested today{student.student_id ? ` · ${student.student_id}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => void rejectOrBanStudent(student.id)}
                    aria-label={`Decline ${student.name}`}
                    className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center text-[var(--muted)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => void approveStudent(student.id)}
                    aria-label={`Approve ${student.name}`}
                    className="btn-primary w-10 h-10 min-h-[40px] rounded-[12px] flex items-center justify-center"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Set Daily Goal Modal */}
      {showGoalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="glass w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Set Daily Goal</h3>
              <button
                onClick={() => setShowGoalModal(false)}
                aria-label="Close"
                className="glass w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveGoal} className="space-y-3">
              <label className="block text-[12px] font-bold text-[var(--muted)]">
                Items to complete today
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="glass-input w-full px-3.5 text-sm font-bold"
              />
              <button type="submit" className="btn-primary w-full text-sm">
                {goalSaved ? "Saved!" : "Update Goal"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Announcement Composer Modal */}
      {showAnnounceModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="glass w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Post Class Announcement</h3>
              <button
                onClick={() => setShowAnnounceModal(false)}
                aria-label="Close"
                className="glass w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="glass-input w-full px-3.5 text-sm"
              />
              <textarea
                required
                rows={4}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write your message to the class..."
                className="glass-input w-full p-3.5 text-sm"
              />
              <div className="flex items-center justify-between gap-3">
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                  className="glass-input px-3 text-xs font-bold"
                >
                  <option value="normal">Normal Priority</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPinned}
                    onChange={(e) => setAnnPinned(e.target.checked)}
                    className="w-4 h-4"
                  />
                  Pin to Home
                </label>
              </div>
              <button type="submit" className="btn-primary w-full text-sm">
                Publish Announcement
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
