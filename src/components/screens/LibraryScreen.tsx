"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Search, FileText } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { SUBJECT_COLORS } from "@/types/school";

export function LibraryScreen() {
  const { db, currentUser, openSubject, openFileViewer, getFileProgress } = useSchool();
  const [query, setQuery] = useState("");

  const classId = currentUser?.class_id;
  const subjects = useMemo(
    () =>
      db.subjects
        .filter((s) => s.class_id === classId && !s.hidden)
        .sort((a, b) => a.order - b.order),
    [db.subjects, classId]
  );

  const trimmed = query.trim().toLowerCase();

  // Global search across subjects & files (Section 2 & 8)
  const matchingFiles = useMemo(() => {
    if (!trimmed) return [];
    const subMap = new Map(subjects.map((s) => [s.id, s]));
    const catMap = new Map(
      db.categories.filter((c) => subMap.has(c.subject_id)).map((c) => [c.id, c])
    );
    return db.files.filter((f) => {
      const cat = catMap.get(f.category_id);
      if (!cat || f.visibility !== "visible") return false;
      const sub = subMap.get(cat.subject_id);
      return (
        f.title.toLowerCase().includes(trimmed) ||
        (sub?.name.toLowerCase().includes(trimmed) ?? false) ||
        f.tags.some((t) => t.toLowerCase().includes(trimmed))
      );
    });
  }, [trimmed, subjects, db.categories, db.files]);

  const filteredSubjects = subjects.filter((s) =>
    trimmed ? s.name.toLowerCase().includes(trimmed) : true
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Library</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Browse subjects, notes, assignments, and past papers.
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-5 h-5 text-[var(--text-secondary)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search subjects, files, or tags..."
          className="w-full sg-touch pl-12 pr-4 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
        />
      </div>

      {/* Matching Files when searching */}
      {trimmed && (
        <section className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
            Matching Files ({matchingFiles.length})
          </h2>
          {matchingFiles.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">No matching files found.</p>
          ) : (
            <div className="space-y-2">
              {matchingFiles.map((file) => {
                const prog = getFileProgress(file.id);
                return (
                  <button
                    key={file.id}
                    onClick={() => openFileViewer(file.id)}
                    className="w-full sg-card sg-touch p-4 flex items-center justify-between gap-3 text-left hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-5 h-5 text-[var(--accent-primary)] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{file.title}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {file.tags.join(" • ") || file.type.toUpperCase()}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-primary)] shrink-0">
                      {prog?.status === "completed" ? "Completed" : "Open"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2-Column Grid of Pastel Subject Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:gap-5">
        {filteredSubjects.map((subject) => {
          const palette = SUBJECT_COLORS[subject.color] ?? SUBJECT_COLORS.mathematics;
          const subCats = db.categories.filter((c) => c.subject_id === subject.id);
          const catIds = new Set(subCats.map((c) => c.id));
          const subFiles = db.files.filter(
            (f) => catIds.has(f.category_id) && f.visibility === "visible"
          );
          const completedCount = subFiles.filter(
            (f) => getFileProgress(f.id)?.status === "completed"
          ).length;
          const dueCount = subFiles.filter(
            (f) => f.deadline && getFileProgress(f.id)?.status !== "completed"
          ).length;
          const pct = subFiles.length
            ? Math.round((completedCount / subFiles.length) * 100)
            : 0;

          return (
            <button
              key={subject.id}
              onClick={() => openSubject(subject.id)}
              style={{ backgroundColor: palette.bg, color: palette.text }}
              className="rounded-[20px] p-4 sm:p-5 text-left flex flex-col justify-between gap-4 min-h-[154px] transition-transform active:scale-[0.99] hover:opacity-95 border border-black/5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-white/60 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                {dueCount > 0 && (
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-white/75">
                    {dueCount} due
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg leading-tight">
                    {subject.name}
                  </h3>
                  <p className="text-xs font-semibold opacity-80 mt-0.5">
                    {subFiles.length} {subFiles.length === 1 ? "file" : "files"}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>Progress</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/60 overflow-hidden">
                    <div
                      style={{ width: `${pct}%`, backgroundColor: palette.text }}
                      className="h-full rounded-full transition-all"
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
