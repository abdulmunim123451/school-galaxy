"use client";

import React, { useMemo, useState } from "react";
import { Bookmark, ChevronLeft, Folder, Search } from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import {
  LevelTag,
  PageCountTag,
  PdfPageIcon,
  StatusChip,
} from "@/components/ui/GlassUI";

export function CategoryScreen() {
  const {
    db,
    selectedSubjectId,
    selectedCategoryId,
    setActiveScreen,
    openCategory,
    openFileViewer,
    getFileProgress,
  } = useSchool();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "not_started" | "opened" | "completed"
  >("all");

  const subject = db.subjects.find((s) => s.id === selectedSubjectId);
  const category = db.categories.find((c) => c.id === selectedCategoryId);

  const subFolders = useMemo(
    () =>
      category
        ? db.categories
            .filter((c) => c.parent_id === category.id)
            .sort((a, b) => a.order - b.order)
        : [],
    [db.categories, category]
  );

  const allCategoryFiles = useMemo(() => {
    if (!category) return [];
    const childIds = subFolders.map((sf) => sf.id);
    const validIds = new Set([category.id, ...childIds]);
    return db.files.filter(
      (f) => validIds.has(f.category_id) && f.visibility === "visible"
    );
  }, [category, subFolders, db.files]);

  const files = useMemo(() => {
    return allCategoryFiles
      .filter((f) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          f.title.toLowerCase().includes(q) ||
          (f.chapter?.toLowerCase().includes(q) ?? false) ||
          f.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .filter((f) => {
        if (statusFilter === "all") return true;
        const st = getFileProgress(f.id)?.status ?? "not_started";
        return st === statusFilter;
      });
  }, [allCategoryFiles, query, statusFilter, getFileProgress]);

  if (!category || !subject) {
    return (
      <button
        onClick={() => setActiveScreen("library")}
        className="glass w-10 h-10 rounded-[12px] flex items-center justify-center"
        aria-label="Back to Library"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
    );
  }

  const parentCat = category.parent_id
    ? db.categories.find((c) => c.id === category.parent_id)
    : null;

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() =>
              parentCat ? openCategory(parentCat.id) : setActiveScreen("subject")
            }
            aria-label="Back"
            className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--muted)] truncate">
              <span className="hidden md:inline">Library › </span>
              {parentCat ? `${subject.name} › ${parentCat.name}` : subject.name}
            </p>
            <h1 className="font-display text-[26px] md:text-[28px] font-bold truncate">
              {category.name}
            </h1>
          </div>
        </div>

        {/* Search box */}
        <div className="relative md:w-64">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search in ${category.name}`}
            className="glass-input w-full h-[46px] rounded-[14px] pl-10 pr-4 text-[13px]"
          />
        </div>
      </div>

      {/* Sub-folders */}
      {subFolders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subFolders.map((folder) => (
            <button
              key={folder.id}
              onClick={() => openCategory(folder.id)}
              className="glass glass-interactive px-3.5 py-2 rounded-[14px] flex items-center gap-2 text-[13px] font-semibold"
            >
              <Folder className="w-4 h-4 text-[var(--accent)]" />
              {folder.name}
            </button>
          ))}
        </div>
      )}

      {/* Filter Chips Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: `All ${allCategoryFiles.length}` },
            { id: "not_started", label: "Not started" },
            { id: "opened", label: "Opened" },
            { id: "completed", label: "Completed" },
          ] as const
        ).map((chip) => {
          const selected = statusFilter === chip.id;
          return (
            <button
              key={chip.id}
              onClick={() => setStatusFilter(chip.id)}
              style={
                selected
                  ? {
                      background: "rgba(139,124,255,0.5)",
                      border: "1px solid rgba(139,124,255,0.8)",
                      color: "#F4F6FF",
                    }
                  : undefined
              }
              className={`sg-touch px-4 py-2 rounded-[14px] text-[12px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                selected ? "" : "glass text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* File Cards: 1-col Mobile, 3-col Desktop */}
      {files.length === 0 ? (
        <div className="glass p-8 text-center text-[14px] text-[var(--muted)]">
          No files match your filter in this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
          {files.map((file) => {
            const prog = getFileProgress(file.id);
            const status = prog?.status ?? "not_started";
            const pageCount = file.demo_pages?.length ?? 4;

            return (
              <div
                key={file.id}
                className="glass p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <PdfPageIcon label={file.type.toUpperCase()} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-1.5">
                      <h3 className="font-display text-[15px] font-bold leading-snug line-clamp-2">
                        {file.title}
                      </h3>
                      {prog?.bookmarked && (
                        <Bookmark className="w-4 h-4 text-[var(--accent)] fill-current shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--muted)] truncate">
                      {file.chapter || file.description || `${file.points} XP`}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <LevelTag difficulty={file.difficulty} />
                      <PageCountTag
                        text={file.type === "pdf" ? `${pageCount} pages` : `+${file.points} XP`}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <StatusChip status={status} />
                  <button
                    onClick={() => openFileViewer(file.id)}
                    className={`${
                      status === "completed" ? "btn-secondary" : "btn-primary"
                    } px-4 py-2 text-[13px] min-h-[38px]`}
                  >
                    {status === "completed"
                      ? "Review"
                      : status === "opened"
                      ? "Continue"
                      : "Open"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
