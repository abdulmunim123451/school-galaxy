"use client";

import React, { useState } from "react";
import {
  Ban,
  Check,
  Eye,
  Megaphone,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AnnouncementPriority } from "@/types/school";

export function OwnerControlScreen() {
  const {
    db,
    enterViewAsAdmin,
    setActiveScreen,
    createClass,
    deleteClass,
    assignClassAdmin,
    removeClassAdmin,
    approveStudent,
    rejectOrBanStudent,
    moveStudentToClass,
    postAnnouncement,
    updateSchoolSettings,
    resetDemoData,
  } = useSchool();

  const [newClassName, setNewClassName] = useState("");
  const [newClassCode, setNewClassCode] = useState("");
  const [classError, setClassError] = useState<string | null>(null);

  const [schoolNameInput, setSchoolNameInput] = useState(db.settings.school_name);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("important");
  const [annPinned, setAnnPinned] = useState(true);

  const [selectedAdminUser, setSelectedAdminUser] = useState<Record<string, string>>({});

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    setClassError(null);
    const res = createClass(newClassName, newClassCode);
    if (!res.ok) {
      setClassError(res.error ?? "Could not create class");
      return;
    }
    setNewClassName("");
    setNewClassCode("");
  };

  const handleSchoolAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    postAnnouncement({
      scope: "school",
      class_id: null,
      title: annTitle.trim(),
      body: annBody.trim(),
      priority: annPriority,
      pinned: annPinned,
    });
    setAnnTitle("");
    setAnnBody("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Owner Control Center
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {db.settings.school_name} Administration
          </h1>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={() => setActiveScreen("owner_analytics")}
            className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-bold"
          >
            Analytics & Audit Log
          </button>
          <button
            onClick={resetDemoData}
            className="sg-touch px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Create Class */}
      <section className="sg-card p-5 space-y-3">
        <h2 className="font-extrabold text-base">Create Class</h2>
        {classError && (
          <p className="text-xs font-bold text-[var(--status-warning)]">{classError}</p>
        )}
        <form onSubmit={handleCreateClass} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            placeholder="Class Name (e.g. Grade 12 - A)"
            className="flex-1 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <input
            type="text"
            required
            value={newClassCode}
            onChange={(e) => setNewClassCode(e.target.value)}
            placeholder="Invite Code (e.g. GALAXY12A)"
            className="sm:w-48 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold uppercase"
          />
          <button
            type="submit"
            className="sg-touch px-5 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create Class
          </button>
        </form>
      </section>

      {/* All Classes & Class Admin Cards (Screen 16) */}
      <section className="space-y-4">
        <h2 className="font-extrabold text-lg flex items-center gap-2">
          <Shield className="w-5 h-5 text-[var(--accent-primary)]" />
          All Classes & Class Admins
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {db.classes.map((cls) => {
            const admins = db.class_admins
              .filter((ca) => ca.class_id === cls.id)
              .map((ca) => db.users.find((u) => u.id === ca.user_id))
              .filter(Boolean);
            const studentCount = db.users.filter(
              (u) => u.class_id === cls.id && u.status === "active"
            ).length;
            const eligibleCandidates = db.users.filter(
              (u) =>
                u.role !== "owner" &&
                u.status === "active" &&
                !admins.some((a) => a?.id === u.id)
            );

            return (
              <div key={cls.id} className="sg-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-lg">{cls.name}</h3>
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      Code: <span className="font-bold text-[var(--text-main)]">{cls.code}</span> •{" "}
                      {studentCount} active members
                    </p>
                  </div>
                  <button
                    onClick={() => deleteClass(cls.id)}
                    aria-label={`Delete ${cls.name}`}
                    className="p-2 rounded-xl text-[var(--status-warning)] hover:bg-[var(--status-warning-bg)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Class Admin Cards */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Class Admins
                  </p>
                  {admins.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No class admin assigned.</p>
                  ) : (
                    admins.map((admin) => (
                      <div
                        key={admin!.id}
                        className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{admin!.name}</p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {admin!.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => setActiveScreen("library")}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] text-xs font-bold"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => enterViewAsAdmin(cls.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View as admin
                          </button>
                          <button
                            onClick={() => removeClassAdmin(admin!.id, cls.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--status-warning-bg)] text-[var(--status-warning)] text-xs font-bold"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Assign Class Admin */}
                {eligibleCandidates.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <select
                      value={selectedAdminUser[cls.id] ?? ""}
                      onChange={(e) =>
                        setSelectedAdminUser((prev) => ({ ...prev, [cls.id]: e.target.value }))
                      }
                      className="flex-1 sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                    >
                      <option value="">Assign a Class Admin...</option>
                      {eligibleCandidates.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        const uid = selectedAdminUser[cls.id];
                        if (uid) assignClassAdmin(uid, cls.id);
                      }}
                      className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] text-xs font-bold flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                    >
                      <UserPlus className="w-4 h-4" />
                      Assign
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* School-Wide Announcement & Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="sg-card p-5 space-y-3">
          <h2 className="font-extrabold text-base flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[var(--accent-primary)]" />
            School-Wide Announcement
          </h2>
          <form onSubmit={handleSchoolAnnouncement} className="space-y-3">
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Title"
              className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
            />
            <textarea
              required
              rows={3}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Message for the entire school..."
              className="w-full p-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                />
                Pin to Home
              </label>
            </div>
            <button
              type="submit"
              className="sg-touch w-full rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold"
            >
              Send to All Classes
            </button>
          </form>
        </section>

        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">School Settings & Students</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={schoolNameInput}
              onChange={(e) => setSchoolNameInput(e.target.value)}
              className="flex-1 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold"
            />
            <button
              onClick={() => updateSchoolSettings({ school_name: schoolNameInput.trim() || "School Galaxy" })}
              className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-bold"
            >
              Save Name
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {db.users
              .filter((u) => u.role !== "owner")
              .map((u) => (
                <div
                  key={u.id}
                  className="p-3 rounded-xl border border-[var(--border-card)] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{u.name}</p>
                    <p className="text-[var(--text-secondary)]">
                      {u.role} • {u.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Move ${u.name} to class`}
                      value={u.class_id ?? ""}
                      onChange={(e) => moveStudentToClass(u.id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-page)] font-semibold"
                    >
                      {db.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {u.status === "pending" ? (
                      <button
                        onClick={() => approveStudent(u.id)}
                        className="p-1.5 rounded-lg bg-[var(--status-success-bg)] text-[var(--status-success)]"
                        aria-label="Approve"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => rejectOrBanStudent(u.id)}
                        className="p-1.5 rounded-lg bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                        aria-label="Ban"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
