"use client";

import React, { useMemo, useState } from "react";
import { BellRing, CheckCircle2, ClipboardCheck, FileText } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { ProgressBar } from "@/components/ui/GlassUI";

export function AdminSubmissionsScreen() {
  const { db, effectiveAdminClassId, gradeSubmission, sendReminder } = useSchool();

  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});
  const [remindedFileId, setRemindedFileId] = useState<string | null>(null);

  const classFiles = useMemo(() => {
    const classSubjects = db.subjects.filter((s) => s.class_id === effectiveAdminClassId);
    const subIds = new Set(classSubjects.map((s) => s.id));
    const catIds = new Set(
      db.categories.filter((c) => subIds.has(c.subject_id)).map((c) => c.id)
    );
    return db.files.filter((f) => catIds.has(f.category_id) && f.visibility === "visible");
  }, [db.subjects, db.files, db.categories, effectiveAdminClassId]);

  const classStudents = useMemo(
    () =>
      db.users.filter(
        (u) =>
          u.class_id === effectiveAdminClassId &&
          u.role === "student" &&
          u.status === "active"
      ),
    [db.users, effectiveAdminClassId]
  );

  const fileIds = new Set(classFiles.map((f) => f.id));
  const classSubmissions = (db.submissions ?? []).filter((s) => fileIds.has(s.file_id));

  const handleGrade = async (submId: string) => {
    const marks = Math.max(0, Math.min(100, parseInt(marksDraft[submId] ?? "90", 10) || 0));
    const feedback = (feedbackDraft[submId] ?? "").trim() || "Well done!";
    await gradeSubmission(submId, marks, feedback);
  };

  const handleRemindPending = async (
    fileId: string,
    fileTitle: string,
    pendingIds: string[]
  ) => {
    await Promise.all(
      pendingIds.map((uid) =>
        sendReminder(
          uid,
          `Reminder: "${fileTitle}" is still pending. Please review and mark it completed.`
        )
      )
    );
    setRemindedFileId(fileId);
    setTimeout(() => setRemindedFileId(null), 2500);
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
          Grading & Tracking
        </p>
        <h1 className="font-display text-[26px] md:text-[28px] font-bold">
          Submissions & Per-File Stats
        </h1>
      </div>

      {/* Student Submissions */}
      <section className="glass p-5 space-y-4">
        <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-[var(--accent)]" />
          Solved Sheet Submissions ({classSubmissions.length})
        </h2>

        {classSubmissions.length === 0 ? (
          <p className="text-[13px] text-[var(--muted)]">No student submissions yet.</p>
        ) : (
          <div className="space-y-3">
            {classSubmissions.map((subm) => {
              const student = db.users.find((u) => u.id === subm.user_id);
              const file = db.files.find((f) => f.id === subm.file_id);
              return (
                <div
                  key={subm.id}
                  className="p-4 rounded-2xl bg-white/5 border border-[var(--divider)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[14px]">
                        {student?.name ?? "Student"} — {file?.title ?? "Assignment"}
                      </p>
                      <p className="text-[12px] text-[var(--muted)]">
                        {subm.file_name} · {new Date(subm.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-[10px] text-[11px] font-bold ${
                        subm.status === "checked"
                          ? "bg-[#6EE7B7]/20 text-[var(--success)]"
                          : "bg-[#5EE1F5]/20 text-[var(--accent)]"
                      }`}
                    >
                      {subm.status === "checked"
                        ? `Checked (${subm.marks}/${subm.max_marks})`
                        : "Needs Review"}
                    </span>
                  </div>

                  {subm.status === "checked" ? (
                    <p className="text-[12px] text-[var(--muted)] bg-white/5 p-3 rounded-xl">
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
                        placeholder="Marks"
                        className="glass-input sm:w-28 px-3 text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={feedbackDraft[subm.id] ?? ""}
                        onChange={(e) =>
                          setFeedbackDraft((p) => ({ ...p, [subm.id]: e.target.value }))
                        }
                        placeholder="Write feedback..."
                        className="glass-input flex-1 px-3 text-xs"
                      />
                      <button
                        onClick={() => void handleGrade(subm.id)}
                        className="btn-primary px-4 text-xs flex items-center justify-center gap-1.5"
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

      {/* Per-File Completion Stats */}
      <section className="glass p-5 space-y-4">
        <h2 className="font-display text-[16px] font-bold flex items-center gap-2">
          <FileText className="w-5 h-5 text-[var(--accent)]" />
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
                className="p-4 rounded-2xl bg-white/5 border border-[var(--divider)] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[14px]">{file.title}</p>
                    <p className="text-[12px] text-[var(--muted)]">
                      {completedUsers.length} completed · {openedUsers.length} opened ·{" "}
                      {pendingUsers.length} pending ({pct}%)
                    </p>
                  </div>
                  {pendingUsers.length > 0 && (
                    <button
                      onClick={() =>
                        void handleRemindPending(
                          file.id,
                          file.title,
                          pendingUsers.map((u) => u.id)
                        )
                      }
                      className="btn-secondary px-3 text-xs flex items-center gap-1.5"
                    >
                      <BellRing className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {remindedFileId === file.id ? "Reminders Sent" : "Remind Pending"}
                    </button>
                  )}
                </div>
                <ProgressBar percent={pct} />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
