"use client";

import React, { useState } from "react";
import {
  Check,
  FolderPlus,
  Megaphone,
  Plus,
  Target,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AnnouncementPriority } from "@/types/school";

export function AdminDashboardScreen() {
  const {
    db,
    effectiveAdminClassId,
    setActiveScreen,
    approveStudent,
    rejectOrBanStudent,
    postAnnouncement,
    setDailyGoal,
  } = useSchool();

  const [showAnnounceModal, setShowAnnounceModal] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("normal");
  const [annPinned, setAnnPinned] = useState(false);

  const [goalInput, setGoalInput] = useState("2");
  const [goalSaved, setGoalSaved] = useState(false);

  const cls = db.classes.find((c) => c.id === effectiveAdminClassId);
  const classStudents = db.users.filter(
    (u) => u.class_id === effectiveAdminClassId && u.role === "student"
  );
  const activeStudents = classStudents.filter((u) => u.status === "active");
  const pendingStudents = classStudents.filter((u) => u.status === "pending");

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

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim() || !effectiveAdminClassId) return;
    postAnnouncement({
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

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, parseInt(goalInput, 10) || 2);
    setDailyGoal(effectiveAdminClassId, num);
    setGoalSaved(true);
    setTimeout(() => setGoalSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Class Admin Dashboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {cls?.name ?? "Class Overview"}
          </h1>
          {cls && (
            <p className="text-xs font-semibold text-[var(--text-secondary)] mt-0.5">
              Invite Code: <span className="font-extrabold text-[var(--text-main)]">{cls.code}</span>
            </p>
          )}
        </div>
      </div>

      {/* Class Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Active Students</p>
          <p className="text-2xl font-extrabold">{activeStudents.length}</p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Pending Requests</p>
          <p className="text-2xl font-extrabold text-[var(--status-warning)]">
            {pendingStudents.length}
          </p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Study Files</p>
          <p className="text-2xl font-extrabold">{classFiles.length}</p>
        </div>
        <div className="sg-card p-4 space-y-1">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Avg Completion</p>
          <p className="text-2xl font-extrabold text-[var(--status-success)]">{avgCompletion}%</p>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="sg-card p-5 space-y-3">
        <h2 className="font-extrabold text-base">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => setActiveScreen("admin_subjects")}
            className="sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 text-sm font-bold"
          >
            <Plus className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            Add Subject
          </button>
          <button
            onClick={() => setActiveScreen("admin_subjects")}
            className="sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 text-sm font-bold"
          >
            <Upload className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            Upload Files
          </button>
          <button
            onClick={() => setShowAnnounceModal(true)}
            className="sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 text-sm font-bold"
          >
            <Megaphone className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            Announce
          </button>
          <button
            onClick={() => setActiveScreen("admin_students")}
            className="sg-touch p-3.5 rounded-2xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-2.5 text-sm font-bold"
          >
            <Users className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            Student Stats
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pending Approvals */}
        <section className="sg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base flex items-center gap-2">
              <Users className="w-5 h-5 text-[var(--accent-primary)]" />
              Pending Approvals
            </h2>
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              {pendingStudents.length} waiting
            </span>
          </div>

          {pendingStudents.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-3">
              No pending join requests right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingStudents.map((student) => (
                <div
                  key={student.id}
                  className="p-3.5 rounded-2xl border border-[var(--border-card)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{student.name}</p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {student.email} {student.student_id ? `• ${student.student_id}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => approveStudent(student.id)}
                      aria-label={`Approve ${student.name}`}
                      className="sg-touch px-3 rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success)] text-xs font-bold flex items-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                      Approve
                    </button>
                    <button
                      onClick={() => rejectOrBanStudent(student.id)}
                      aria-label={`Reject ${student.name}`}
                      className="sg-touch px-2.5 rounded-xl bg-[var(--status-warning-bg)] text-[var(--status-warning)] text-xs font-bold"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Set Class Daily Goal */}
        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Target className="w-5 h-5 text-[var(--accent-primary)]" />
            Set Daily Goal
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Set how many study items students in {cls?.name ?? "this class"} should complete today.
          </p>
          <form onSubmit={handleSaveGoal} className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={20}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="w-24 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold"
            />
            <button
              type="submit"
              className="sg-touch px-5 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold hover:bg-[var(--accent-hover)]"
            >
              Update Goal
            </button>
            {goalSaved && (
              <span className="text-xs font-bold text-[var(--status-success)]">Saved!</span>
            )}
          </form>
        </section>
      </div>

      {/* Announcement Composer Modal */}
      {showAnnounceModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="sg-card w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg">Post Class Announcement</h3>
              <button
                onClick={() => setShowAnnounceModal(false)}
                className="sg-touch px-2 rounded-xl hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
              />
              <textarea
                required
                rows={4}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Write your message to the class..."
                className="w-full p-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
              />
              <div className="flex items-center justify-between gap-3">
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                  className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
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
              <button
                type="submit"
                className="sg-touch w-full rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold"
              >
                Publish Announcement
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
