"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { PdfPageIcon, ProgressBar, SubjectOrb } from "@/components/ui/GlassUI";

export function LibraryScreen() {
  const { db, currentUser, openSubject, openFileViewer, getFileProgress } = useSchool();
  const [query, setQuery] = useState("");

  const classId = currentUser?.class_id;
  const userClass = db.classes.find((c) => c.id === classId);
  const subjects = useMemo(
    () =>
      db.subjects
        .filter((s) => s.class_id === classId && !s.hidden)
        .sort((a, b) => a.order - b.order),
    [db.subjects, classId]
  );

  const trimmed = query.trim().toLowerCase();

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
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="font-display text-[26px] md:text-[28px] font-bold">Library</h1>
        <p className="text-[13px] text-[var(--muted)]">
          {userClass?.name ?? "Your class"} · tap a subject to open it
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="w-4 h-4 text-[var(--muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search books, papers, assignments"
          className="glass-input w-full h-[46px] rounded-[14px] pl-11 pr-4 text-[14px]"
        />
      </div>

      {/* Matching Files */}
      {trimmed && (
        <section className="space-y-2.5">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Matching Files ({matchingFiles.length})
          </h2>
          {matchingFiles.length === 0 ? (
            <p className="text-[13px] text-[var(--muted)]">No matching files found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matchingFiles.map((file) => {
                const prog = getFileProgress(file.id);
                return (
                  <button
                    key={file.id}
                    onClick={() => openFileViewer(file.id)}
                    className="glass glass-interactive p-3.5 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PdfPageIcon label={file.type.toUpperCase()} />
                      <div className="min-w-0">
                        <p className="font-display text-[15px] font-bold truncate">{file.title}</p>
                        <p className="text-[12px] text-[var(--muted)] truncate">
                          {file.chapter || file.tags.join(" · ") || file.type.toUpperCase()}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent)] shrink-0">
                      {prog?.status === "completed" ? "Review" : "Open"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2-Column (Mobile) / 3-Column (Desktop) Subject Glass Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
        {filteredSubjects.map((subject) => {
          const subCats = db.categories.filter((c) => c.subject_id === subject.id);
          const catIds = new Set(subCats.map((c) => c.id));
          const subFiles = db.files.filter(
            (f) => catIds.has(f.category_id) && f.visibility === "visible"
          );
          const completedCount = subFiles.filter(
            (f) => getFileProgress(f.id)?.status === "completed"
          ).length;
          const pct = subFiles.length
            ? Math.round((completedCount / subFiles.length) * 100)
            : 0;

          return (
            <button
              key={subject.id}
              onClick={() => openSubject(subject.id)}
              className="glass glass-interactive p-4 text-left flex flex-col justify-between min-h-[148px]"
            >
              <SubjectOrb color={subject.color} size={42} />

              <div className="space-y-2 mt-3 min-w-0 w-full">
                <div>
                  <h3 className="font-display text-[15px] sm:text-[17px] font-bold truncate">
                    {subject.name}
                  </h3>
                  <p className="text-[12px] text-[var(--muted)] mt-0.5">
                    {subFiles.length} files · {pct}%
                  </p>
                </div>
                <ProgressBar percent={pct} />
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
