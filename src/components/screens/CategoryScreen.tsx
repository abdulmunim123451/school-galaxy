"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  FileText,
  Folder,
  Link as LinkIcon,
  Search,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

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
    "all" | "not_started" | "opened" | "completed" | "bookmarked"
  >("all");
  const [sortBy, setSortBy] = useState<"newest" | "deadline" | "points">("newest");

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

  const files = useMemo(() => {
    if (!category) return [];
    const childIds = subFolders.map((sf) => sf.id);
    const validIds = new Set([category.id, ...childIds]);
    return db.files
      .filter((f) => validIds.has(f.category_id) && f.visibility === "visible")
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
        const prog = getFileProgress(f.id);
        if (statusFilter === "bookmarked") return Boolean(prog?.bookmarked);
        const st = prog?.status ?? "not_started";
        return st === statusFilter;
      })
      .sort((a, b) => {
        if (sortBy === "points") return b.points - a.points;
        if (sortBy === "deadline") {
          if (!a.deadline) return 1;
          if (!b.deadline) return -1;
          return a.deadline < b.deadline ? -1 : 1;
        }
        return b.created_at < a.created_at ? -1 : 1;
      });
  }, [category, subFolders, db.files, query, statusFilter, sortBy, getFileProgress]);

  if (!category || !subject) {
    return (
      <button
        onClick={() => setActiveScreen("library")}
        className="sg-touch inline-flex items-center gap-2 text-sm font-bold text-[var(--accent-primary)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Library
      </button>
    );
  }

  const parentCat = category.parent_id
    ? db.categories.find((c) => c.id === category.parent_id)
    : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-secondary)]">
        <button
          onClick={() =>
            parentCat ? openCategory(parentCat.id) : setActiveScreen("subject")
          }
          className="sg-touch inline-flex items-center gap-2 hover:text-[var(--text-main)]"
        >
          <ArrowLeft className="w-4 h-4" />
          {parentCat ? parentCat.name : subject.name}
        </button>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {subject.name}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{category.name}</h1>
      </div>

      {/* Sub-folders */}
      {subFolders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subFolders.map((folder) => (
            <button
              key={folder.id}
              onClick={() => openCategory(folder.id)}
              className="sg-card sg-touch px-4 py-2.5 flex items-center gap-2 text-sm font-bold hover:border-[var(--accent-primary)] transition-colors"
            >
              <Folder className="w-4 h-4 text-[var(--accent-primary)]" />
              {folder.name}
            </button>
          ))}
        </div>
      )}

      {/* Search, Filter, Sort */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files in this category..."
            className="w-full sg-touch pl-10 pr-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
          />
        </div>

        <div className="flex gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as typeof statusFilter)
            }
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold"
          >
            <option value="all">All Status</option>
            <option value="not_started">Not Started</option>
            <option value="opened">Opened</option>
            <option value="completed">Completed</option>
            <option value="bookmarked">Bookmarked</option>
          </select>

          <select
            aria-label="Sort files"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold"
          >
            <option value="newest">Newest</option>
            <option value="deadline">Deadline</option>
            <option value="points">Highest XP</option>
          </select>
        </div>
      </div>

      {/* File List */}
      {files.length === 0 ? (
        <div className="sg-card p-8 text-center text-sm text-[var(--text-secondary)]">
          No files match your filter in this category.
        </div>
      ) : (
        <div className="space-y-3">
          {files.map((file) => {
            const prog = getFileProgress(file.id);
            const status = prog?.status ?? "not_started";
            return (
              <button
                key={file.id}
                onClick={() => openFileViewer(file.id)}
                className="w-full sg-card sg-touch p-4 sm:p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--accent-primary)] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                    {file.type === "link" ? (
                      <LinkIcon className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm sm:text-base truncate">{file.title}</h3>
                      {prog?.bookmarked && (
                        <Bookmark className="w-4 h-4 text-[var(--accent-primary)] shrink-0 fill-current" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {[
                        file.chapter,
                        file.year ? `Year ${file.year}` : null,
                        `+${file.points} XP`,
                        file.deadline
                          ? `Due ${new Date(file.deadline).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                </div>

                {/* Status Chip */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {status === "completed" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--status-success-bg)] text-[var(--status-success)]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Completed
                    </span>
                  ) : status === "opened" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#E3E8FF] text-[#2B3FB8]">
                      <Clock className="w-3.5 h-3.5" />
                      Opened (p.{prog?.last_page ?? 1})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      Not Started
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
