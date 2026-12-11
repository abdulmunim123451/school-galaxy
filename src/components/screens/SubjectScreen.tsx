"use client";

import React from "react";
import {
  Book,
  ChevronLeft,
  ClipboardCheck,
  FileCheck,
  FileSpreadsheet,
  FolderOpen,
  NotebookPen,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { ProgressBar, SubjectOrb } from "@/components/ui/GlassUI";

function getCategoryIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("book")) return <Book className="w-5 h-5" strokeWidth={1.8} />;
  if (lower.includes("note")) return <NotebookPen className="w-5 h-5" strokeWidth={1.8} />;
  if (lower.includes("assign")) return <ClipboardCheck className="w-5 h-5" strokeWidth={1.8} />;
  if (lower.includes("work")) return <FileSpreadsheet className="w-5 h-5" strokeWidth={1.8} />;
  if (lower.includes("past") || lower.includes("model"))
    return <FileCheck className="w-5 h-5" strokeWidth={1.8} />;
  return <FolderOpen className="w-5 h-5" strokeWidth={1.8} />;
}

export function SubjectScreen() {
  const {
    db,
    selectedSubjectId,
    setActiveScreen,
    openCategory,
    getFileProgress,
  } = useSchool();

  const subject = db.subjects.find((s) => s.id === selectedSubjectId);
  if (!subject) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setActiveScreen("library")}
          className="glass w-10 h-10 rounded-[12px] flex items-center justify-center"
          aria-label="Back to Library"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <p className="text-[14px] text-[var(--muted)]">Subject not found.</p>
      </div>
    );
  }

  const allCats = db.categories.filter((c) => c.subject_id === subject.id);
  const topCategories = allCats
    .filter((c) => c.parent_id === null)
    .sort((a, b) => a.order - b.order);

  const allSubFiles = db.files.filter(
    (f) => allCats.some((c) => c.id === f.category_id) && f.visibility === "visible"
  );
  const completedTotal = allSubFiles.filter(
    (f) => getFileProgress(f.id)?.status === "completed"
  ).length;
  const dueSoonCount = allSubFiles.filter(
    (f) => f.deadline && getFileProgress(f.id)?.status !== "completed"
  ).length;
  const pct = allSubFiles.length
    ? Math.round((completedTotal / allSubFiles.length) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setActiveScreen("library")}
            aria-label="Back to Library"
            className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--muted)]">Library</p>
            <h1 className="font-display text-[26px] md:text-[28px] font-bold truncate">
              {subject.name}
            </h1>
          </div>
        </div>
        <SubjectOrb color={subject.color} size={46} />
      </div>

      {/* SUBJECT PROGRESS Hero Card */}
      <section className="glass-hero p-5 space-y-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Subject Progress
            </p>
            <p className="font-display text-[26px] font-bold leading-tight mt-0.5">{pct}%</p>
          </div>
          <div className="text-right text-[12px] text-[var(--muted)]">
            <p className="font-semibold text-[var(--text)]">{allSubFiles.length} files</p>
            <p>{dueSoonCount} due soon</p>
          </div>
        </div>
        <ProgressBar percent={pct} />
      </section>

      <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)] pt-1">
        Categories
      </p>

      {/* 2-Column (Mobile) / 3-Column (Desktop) Category Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
        {topCategories.map((cat) => {
          const childIds = allCats.filter((c) => c.parent_id === cat.id).map((c) => c.id);
          const relevantIds = new Set([cat.id, ...childIds]);
          const catFiles = allSubFiles.filter((f) => relevantIds.has(f.category_id));
          const catCompleted = catFiles.filter(
            (f) => getFileProgress(f.id)?.status === "completed"
          ).length;
          const catPct = catFiles.length
            ? Math.round((catCompleted / catFiles.length) * 100)
            : 0;

          return (
            <button
              key={cat.id}
              onClick={() => openCategory(cat.id)}
              className="glass glass-interactive p-4 text-left flex flex-col justify-between min-h-[126px]"
            >
              <div
                style={{ background: "rgba(94,225,245,0.14)", color: "var(--accent)" }}
                className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
              >
                {getCategoryIcon(cat.name)}
              </div>

              <div className="space-y-1.5 mt-2 min-w-0 w-full">
                <h3 className="font-display text-[15px] font-bold truncate">{cat.name}</h3>
                <p className="text-[12px] text-[var(--muted)]">
                  {catFiles.length} files · {catPct}%
                </p>
                <ProgressBar percent={catPct} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
