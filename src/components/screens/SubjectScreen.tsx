"use client";

import React from "react";
import {
  ArrowLeft,
  Book,
  ChevronRight,
  ClipboardCheck,
  FileCheck,
  FileSpreadsheet,
  FolderOpen,
  NotebookPen,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { SUBJECT_COLORS } from "@/types/school";

function getCategoryIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("book")) return <Book className="w-5 h-5" />;
  if (lower.includes("note")) return <NotebookPen className="w-5 h-5" />;
  if (lower.includes("assign")) return <ClipboardCheck className="w-5 h-5" />;
  if (lower.includes("work")) return <FileSpreadsheet className="w-5 h-5" />;
  if (lower.includes("past") || lower.includes("model"))
    return <FileCheck className="w-5 h-5" />;
  return <FolderOpen className="w-5 h-5" />;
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
          className="sg-touch inline-flex items-center gap-2 text-sm font-bold text-[var(--accent-primary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Library
        </button>
        <p className="text-sm text-[var(--text-secondary)]">Subject not found.</p>
      </div>
    );
  }

  const palette = SUBJECT_COLORS[subject.color] ?? SUBJECT_COLORS.mathematics;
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
  const pct = allSubFiles.length
    ? Math.round((completedTotal / allSubFiles.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <button
        onClick={() => setActiveScreen("library")}
        className="sg-touch inline-flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-main)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Library
      </button>

      {/* Subject Header */}
      <div
        style={{ backgroundColor: palette.bg, color: palette.text }}
        className="rounded-[20px] p-6 space-y-4 border border-black/5"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider opacity-80">Subject</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{subject.name}</h1>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold">{pct}%</p>
            <p className="text-xs font-semibold opacity-80">
              {completedTotal}/{allSubFiles.length} completed
            </p>
          </div>
        </div>
        <div className="h-2.5 w-full rounded-full bg-white/60 overflow-hidden">
          <div
            style={{ width: `${pct}%`, backgroundColor: palette.text }}
            className="h-full rounded-full transition-all"
          />
        </div>
      </div>

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {topCategories.map((cat) => {
          const childIds = allCats.filter((c) => c.parent_id === cat.id).map((c) => c.id);
          const relevantIds = new Set([cat.id, ...childIds]);
          const catFiles = allSubFiles.filter((f) => relevantIds.has(f.category_id));
          const catCompleted = catFiles.filter(
            (f) => getFileProgress(f.id)?.status === "completed"
          ).length;

          return (
            <button
              key={cat.id}
              onClick={() => openCategory(cat.id)}
              className="sg-card sg-touch p-5 text-left flex items-center justify-between gap-3 hover:border-[var(--accent-primary)] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  style={{ backgroundColor: palette.bg, color: palette.text }}
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                >
                  {getCategoryIcon(cat.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-base truncate">{cat.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {catFiles.length} {catFiles.length === 1 ? "item" : "items"}
                    {childIds.length > 0 ? ` • ${childIds.length} folders` : ""}
                    {catFiles.length > 0 ? ` • ${catCompleted} done` : ""}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[var(--text-secondary)] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
