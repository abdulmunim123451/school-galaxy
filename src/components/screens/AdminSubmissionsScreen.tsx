"use client";

import React, { useMemo, useState } from "react";
import { BellRing, CheckCircle2, ClipboardCheck, FileText } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function AdminSubmissionsScreen() {
  const { db, effectiveAdminClassId, gradeSubmission, sendReminder } = useSchool();

  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});
  const [remindedFileId, setRemindedFileId] = useState<string | null>(null);

  const classSubjects = db.subjects.filter((s) => s.class_id === effectiveAdminClassId);
  const subIds = new Set(classSubjects.map((s) => s.id));
  const catIds = new Set(
    db.categories.filter((c) => subIds.has(c.subject_id)).map((c) => c.id)
  );
  const classFiles = useMemo(
    () => db.files.filter((f) => catIds.has(f.category_id) && f.visibility === "visible"),
    [db.files, catIds]
  );
  const classStudents = useMemo(
    () =>
      db.users.filter(
        (u) => u.class_id === effectiveAdminClassId && u.role === "student" && u.status === "active"
      ),
    [db.users, effectiveAdminClassId]
  );

  const fileIds = new Set(classFiles.map((f) => f.id));
  const classSubmissions = (db.submissions ?? []).filter((s) => fileIds.has(s.file_id));

  const handleGrade = (submId: string) => {
    const marks = Math.max(0, Math.min(100, parseInt(marksDraft[submId] ?? "90", 10) || 0));
    const feedback = (feedbackDraft[submId] ?? "").trim() || "Well done!";
    gradeSubmission(submId, marks, feedback);
  };

  const handleRemindPending = (fileId: string, fileTitle: string, pendingIds: string[]) => {
    pendingIds.forEach((uid) =>
      sendReminder(uid, `Reminder: "${fileTitle}" is still pending. Please review and mark it completed.`)
    );
    setRemindedFileId(fileId);
    setTimeout(() => setRemindedFileId(null), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
          Grading & Tracking
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Submissions & Per-File Stats
        </h1>
      </div>

      {/* 1. Student Submissions */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-[var(--accent-primary)]" />
          Solved Sheet Submissions ({classSubmissions.length})
        </h2>

        {classSubmissions.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No student submissions yet.</p>
        ) : (
          <div className="space-y-3">
            {classSubmissions.map((subm) => {
              const student = db.users.find((u) => u.id === subm.user_id);
              const file = db.files.find((f) => f.id === subm.file_id);
              return (
                <div
                  key={subm.id}
                  className="p-4 rounded-2xl border border-[var(--border-card)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">
                        {student?.name ?? "Student"} — {file?.title ?? "Assignment"}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        File: {subm.file_name} • Submitted{" "}
                        {new Date(subm.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        subm.status === "checked"
                          ? "bg-[var(--status-success-bg)] text-[var(--status-success)]"
                          : "bg-[#E3E8FF] text-[#2B3FB8]"
                      }`}
                    >
                      {subm.status === "checked"
                        ? `Checked (${subm.marks}/${subm.max_marks})`
                        : "Needs Review"}
                    </span>
                  </div>

                  {subm.status === "checked" ? (
                    <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] p-3 rounded-xl">
                      Feedback: {subm.feedback}
                    </p>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={marksDraft[subm.id] ?? "90"}
                        onChange={(e) =>
                          setMarksDraft((p) => ({ ...p, [subm.id]: e.target.value }))
                        }
                        placeholder="Marks / 100"
                        className="sm:w-28 sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={feedbackDraft[subm.id] ?? ""}
                        onChange={(e) =>
                          setFeedbackDraft((p) => ({ ...p, [subm.id]: e.target.value }))
                        }
                        placeholder="Write feedback for the student..."
                        className="flex-1 sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-medium"
                      />
                      <button
                        onClick={() => handleGrade(subm.id)}
                        className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Checked
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Per-File Completion Stats */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <FileText className="w-5 h-5 text-[var(--accent-primary)]" />
          Per-File Completion Stats
        </h2>
        <div className="space-y-3">
          {classFiles.map((file) => {
            const completedUsers = classStudents.filter((st) =>
              db.progress.some(
                (p) => p.user_id === st.id && p.file_id === file.id && p.status === "completed"
              )
            );
            const openedUsers = classStudents.filter((st) =>
              db.progress.some(
                (p) => p.user_id === st.id && p.file_id === file.id && p.status === "opened"
              )
            );
            const pendingUsers = classStudents.filter(
              (st) =>
                !completedUsers.some((c) => c.id === st.id) &&
                !openedUsers.some((o) => o.id === st.id)
            );
            const pct = classStudents.length
              ? Math.round((completedUsers.length / classStudents.length) * 100)
              : 0;

            return (
              <div
                key={file.id}
                className="p-4 rounded-2xl border border-[var(--border-card)] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm">{file.title}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {completedUsers.length} completed • {openedUsers.length} opened •{" "}
                      {pendingUsers.length} pending ({pct}%)
                    </p>
                  </div>
                  {pendingUsers.length > 0 && (
                    <button
                      onClick={() =>
                        handleRemindPending(
                          file.id,
                          file.title,
                          pendingUsers.map((u) => u.id)
                        )
                      }
                      className="sg-touch px-3 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1.5"
                    >
                      <BellRing className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      {remindedFileId === file.id ? "Reminders Sent" : "Remind Pending"}
                    </button>
                  )}
                </div>
                <div className="h-2 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-[var(--status-success)] transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
