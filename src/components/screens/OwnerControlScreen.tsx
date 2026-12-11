"use client";

import React, { useState } from "react";
import { Ban, Check, Megaphone, Plus, RotateCcw, Trash2, UserPlus, X } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AnnouncementPriority } from "@/types/school";
import { Avatar, ProgressBar } from "@/components/ui/GlassUI";

export function OwnerControlScreen() {
  const {
    db,
    currentUser,
    isSupabaseMode,
    enterViewAsAdmin,
    createClass,
    deleteClass,
    rotateClassCode,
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
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [showAnnounceModal, setShowAnnounceModal] = useState(false);

  const [schoolNameInput, setSchoolNameInput] = useState(db.settings.school_name);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("important");
  const [annPinned, setAnnPinned] = useState(true);
  const [selectedAdminUser, setSelectedAdminUser] = useState<Record<string, string>>({});

  const activeMembers = db.users.filter((u) => u.status === "active");
  const totalFiles = db.files.filter((f) => f.visibility === "visible").length;
  const totalCompleted = db.progress.filter((p) => p.status === "completed").length;
  const overallCompletion =
    activeMembers.length && totalFiles
      ? Math.min(100, Math.round((totalCompleted / (activeMembers.length * totalFiles)) * 100))
      : 0;

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setClassError(null);
    const res = await createClass(newClassName, newClassCode);
    if (!res.ok) {
      setClassError(res.error ?? "Could not create class");
      return;
    }
    setNewClassName("");
    setNewClassCode("");
  };

  const handleSchoolAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    await postAnnouncement({
      scope: "school",
      class_id: null,
      title: annTitle.trim(),
      body: annBody.trim(),
      priority: annPriority,
      pinned: annPinned,
    });
    setAnnTitle("");
    setAnnBody("");
    setShowAnnounceModal(false);
  };

  const editingClass = editingClassId
    ? db.classes.find((c) => c.id === editingClassId) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
            Owner
          </p>
          <h1 className="font-display text-[26px] md:text-[28px] font-bold">Control Center</h1>
        </div>
        <Avatar name={currentUser?.name ?? "Owner"} size={42} />
      </header>

      {/* 3 Stat Cards */}
      <section className="grid grid-cols-3 gap-3">
        <div className="glass p-4 text-center space-y-0.5">
          <p className="font-display text-[21px] font-bold">{db.classes.length}</p>
          <p className="text-[12px] text-[var(--muted)]">Classes</p>
        </div>
        <div className="glass p-4 text-center space-y-0.5">
          <p className="font-display text-[21px] font-bold">{activeMembers.length}</p>
          <p className="text-[12px] text-[var(--muted)]">Students</p>
        </div>
        <div className="glass p-4 text-center space-y-0.5">
          <p className="font-display text-[21px] font-bold text-[var(--accent)]">
            {overallCompletion}%
          </p>
          <p className="text-[12px] text-[var(--muted)]">Completion</p>
        </div>
      </section>

      {/* Full-width Primary CTA */}
      <button
        onClick={() => setShowAnnounceModal(true)}
        className="btn-primary w-full text-[14px] flex items-center justify-center gap-2"
      >
        <Megaphone className="w-4 h-4" />
        Post school-wide announcement
      </button>

      {/* Create Class */}
      <section className="glass p-4 sm:p-5 space-y-3">
        <h2 className="font-display text-[15px] font-bold">Create class</h2>
        {classError && <p className="text-xs font-bold text-[var(--danger)]">{classError}</p>}
        <form onSubmit={handleCreateClass} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            placeholder="Class Name (e.g. Grade 12 - A)"
            className="glass-input flex-1 px-3.5 text-sm"
          />
          <input
            type="text"
            required
            value={newClassCode}
            onChange={(e) => setNewClassCode(e.target.value)}
            placeholder="Invite Code"
            className="glass-input sm:w-40 px-3.5 text-sm font-bold uppercase"
          />
          <button
            type="submit"
            className="btn-primary px-5 text-xs flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </form>
      </section>

      {/* All Classes */}
      <section className="space-y-3">
        <h2 className="font-display text-[17px] font-bold">All classes</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {db.classes.map((cls) => {
            const admins = db.class_admins
              .filter((ca) => ca.class_id === cls.id)
              .map((ca) => db.users.find((u) => u.id === ca.user_id))
              .filter(Boolean);
            const students = db.users.filter(
              (u) => u.class_id === cls.id && u.status === "active"
            );
            const clsSubjects = db.subjects.filter((s) => s.class_id === cls.id);
            const subIds = new Set(clsSubjects.map((s) => s.id));
            const catIds = new Set(
              db.categories.filter((c) => subIds.has(c.subject_id)).map((c) => c.id)
            );
            const clsFiles = db.files.filter((f) => catIds.has(f.category_id));
            const clsCompleted = db.progress.filter(
              (p) =>
                p.status === "completed" &&
                students.some((st) => st.id === p.user_id) &&
                clsFiles.some((f) => f.id === p.file_id)
            ).length;
            const pct =
              students.length && clsFiles.length
                ? Math.round((clsCompleted / (students.length * clsFiles.length)) * 100)
                : 0;

            return (
              <div key={cls.id} className="glass p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-[17px] font-bold truncate">{cls.name}</h3>
                    <p className="text-[12px] text-[var(--muted)] truncate mt-0.5">
                      Admin: {admins.map((a) => a?.name).join(", ") || "Unassigned"} ·{" "}
                      {students.length} students
                    </p>
                  </div>
                  <span className="font-display text-[16px] font-bold text-[var(--accent)] shrink-0">
                    {pct}%
                  </span>
                </div>

                <ProgressBar percent={pct} />

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    onClick={() => enterViewAsAdmin(cls.id)}
                    className="btn-primary text-xs px-2"
                  >
                    View as admin
                  </button>
                  <button
                    onClick={() => setEditingClassId(cls.id)}
                    className="btn-secondary text-xs px-2"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => void deleteClass(cls.id)}
                    className="btn-secondary text-xs px-2 text-[var(--danger)]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* School Settings & User Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="glass p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[16px] font-bold">School settings</h2>
            {!isSupabaseMode && (
              <button
                onClick={resetDemoData}
                className="btn-secondary px-3 text-xs flex items-center gap-1.5 min-h-[36px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={schoolNameInput}
              onChange={(e) => setSchoolNameInput(e.target.value)}
              className="glass-input flex-1 px-3.5 text-sm font-bold"
            />
            <button
              onClick={() =>
                void updateSchoolSettings({
                  school_name: schoolNameInput.trim() || "School Galaxy",
                })
              }
              className="btn-primary px-4 text-xs"
            >
              Save
            </button>
          </div>
        </section>

        <section className="glass p-5 space-y-3">
          <h2 className="font-display text-[16px] font-bold">User management</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {db.users
              .filter((u) => u.role !== "owner")
              .map((u) => (
                <div
                  key={u.id}
                  className="p-3 rounded-xl bg-white/5 border border-[var(--divider)] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold truncate">{u.name}</p>
                    <p className="text-[var(--muted)]">
                      {u.role} · {u.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Move ${u.name} to class`}
                      value={u.class_id ?? ""}
                      onChange={(e) => void moveStudentToClass(u.id, e.target.value)}
                      className="glass-input px-2 min-h-[34px] text-xs font-semibold"
                    >
                      {db.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {u.status === "pending" ? (
                      <button
                        onClick={() => void approveStudent(u.id)}
                        className="w-8 h-8 rounded-lg bg-[#6EE7B7]/20 text-[var(--success)] flex items-center justify-center"
                        aria-label="Approve"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => void rejectOrBanStudent(u.id)}
                        className="w-8 h-8 rounded-lg bg-[#FCA5A5]/20 text-[var(--danger)] flex items-center justify-center"
                        aria-label="Ban"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </section>
      </div>

      {/* Edit Class Modal (Admins + Invite Code) */}
      {editingClass && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="glass w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{editingClass.name}</h3>
              <button
                onClick={() => setEditingClassId(null)}
                aria-label="Close"
                className="glass w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-white/5 border border-[var(--divider)] flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="text-[var(--muted)]">Invite Code</p>
                <p className="font-display text-base font-bold text-[var(--accent)]">
                  {editingClass.code}
                  {editingClass.code_active === false ? " (Disabled)" : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => void rotateClassCode(editingClass.id, undefined, true)}
                  className="btn-secondary px-3 min-h-[34px] text-xs"
                >
                  Rotate
                </button>
                <button
                  onClick={() =>
                    void rotateClassCode(
                      editingClass.id,
                      editingClass.code,
                      editingClass.code_active === false
                    )
                  }
                  className="btn-secondary px-3 min-h-[34px] text-xs"
                >
                  {editingClass.code_active === false ? "Enable" : "Disable"}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--muted)]">Assigned Class Admins</p>
              {db.class_admins
                .filter((ca) => ca.class_id === editingClass.id)
                .map((ca) => {
                  const admin = db.users.find((u) => u.id === ca.user_id);
                  if (!admin) return null;
                  return (
                    <div
                      key={admin.id}
                      className="p-2.5 rounded-xl bg-white/5 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold">{admin.name}</span>
                      <button
                        onClick={() => void removeClassAdmin(admin.id, editingClass.id)}
                        className="text-[var(--danger)] font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  );
                })}
            </div>

            <div className="flex gap-2">
              <select
                value={selectedAdminUser[editingClass.id] ?? ""}
                onChange={(e) =>
                  setSelectedAdminUser((p) => ({ ...p, [editingClass.id]: e.target.value }))
                }
                className="glass-input flex-1 px-3 text-xs font-bold"
              >
                <option value="">Assign a Class Admin...</option>
                {db.users
                  .filter((u) => u.role !== "owner" && u.status === "active")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
              <button
                onClick={() => {
                  const uid = selectedAdminUser[editingClass.id];
                  if (uid) void assignClassAdmin(uid, editingClass.id);
                }}
                className="btn-primary px-3.5 text-xs flex items-center gap-1"
              >
                <UserPlus className="w-4 h-4" />
                Assign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* School-Wide Announcement Modal */}
      {showAnnounceModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="glass w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">School-Wide Announcement</h3>
              <button
                onClick={() => setShowAnnounceModal(false)}
                aria-label="Close"
                className="glass w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSchoolAnnouncement} className="space-y-3">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Title"
                className="glass-input w-full px-3.5 text-sm"
              />
              <textarea
                required
                rows={4}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Message for the entire school..."
                className="glass-input w-full p-3.5 text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                  className="glass-input px-3 text-xs font-bold"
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
              <button type="submit" className="btn-primary w-full text-sm">
                Send to All Classes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
