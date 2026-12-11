"use client";

import React, { useEffect, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Flag,
  HardDriveDownload,
  Moon,
  Sun,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";

export function PdfViewerModal() {
  const {
    db,
    currentUser,
    activeFileId,
    closeFileViewer,
    getFileProgress,
    updateFileProgress,
    markFileCompleted,
    toggleBookmark,
    offlineFileIds,
    toggleOfflineFile,
    submitAssignment,
  } = useSchool();

  const file = db.files.find((f) => f.id === activeFileId) ?? null;
  const progress = file ? getFileProgress(file.id) : undefined;

  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [viewerNight, setViewerNight] = useState(false);
  const [xpBanner, setXpBanner] = useState<string | null>(null);
  const [reported, setReported] = useState(false);

  const pages = file?.demo_pages?.length
    ? file.demo_pages
    : [
        `${file?.title ?? "Document"}\n\n${file?.description ?? "Study resource preview."}\n\nURL: ${file?.url ?? ""}`,
      ];
  const totalPages = pages.length;

  useEffect(() => {
    if (file) {
      setPage(Math.min(progress?.last_page ?? 1, totalPages));
      setXpBanner(null);
      setReported(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFileId]);

  if (!file) return null;

  const status = progress?.status ?? "not_started";
  const isExternalPdf =
    file.type === "pdf" &&
    (file.url.startsWith("http://") ||
      file.url.startsWith("https://") ||
      file.url.startsWith("blob:") ||
      file.url.startsWith("data:"));

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    updateFileProgress(file.id, {
      last_page: clamped,
      status: status === "completed" ? "completed" : "opened",
    });
  };

  const handleMarkCompleted = () => {
    const awarded = markFileCompleted(file.id);
    if (awarded > 0) {
      setXpBanner(`Completed! +${awarded} XP earned`);
    } else {
      setXpBanner("Marked as Completed (XP already claimed for this file)");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={file.title}
      className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-xs"
    >
      {/* Top Toolbar */}
      <div className="bg-[var(--bg-card)] border-b border-[var(--border-card)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={closeFileViewer}
            aria-label="Close viewer"
            className="sg-touch flex items-center justify-center rounded-xl border border-[var(--border-card)] px-3 hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="font-bold text-sm sm:text-base truncate">{file.title}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {file.chapter || file.type.toUpperCase()} • {file.points} XP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Zoom & Page Controls */}
          {!isExternalPdf && file.type === "pdf" && (
            <>
              <div className="flex items-center border border-[var(--border-card)] rounded-xl overflow-hidden">
                <button
                  onClick={() => setZoom((z) => Math.max(75, z - 15))}
                  aria-label="Zoom out"
                  className="sg-touch px-2.5 hover:bg-[var(--bg-subtle)]"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-bold">{zoom}%</span>
                <button
                  onClick={() => setZoom((z) => Math.min(160, z + 15))}
                  aria-label="Zoom in"
                  className="sg-touch px-2.5 hover:bg-[var(--bg-subtle)]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center border border-[var(--border-card)] rounded-xl overflow-hidden">
                <button
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1}
                  aria-label="Previous page"
                  className="sg-touch px-2.5 hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs font-bold">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages}
                  aria-label="Next page"
                  className="sg-touch px-2.5 hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          <button
            onClick={() => setViewerNight((n) => !n)}
            aria-label="Toggle reader night mode"
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 text-xs font-semibold"
          >
            {viewerNight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{viewerNight ? "Day" : "Night"}</span>
          </button>

          <button
            onClick={() => toggleBookmark(file.id)}
            aria-label="Bookmark file"
            className={`sg-touch px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold ${
              progress?.bookmarked
                ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                : "border-[var(--border-card)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Bookmark className="w-4 h-4" />
          </button>

          <button
            onClick={() => toggleOfflineFile(file.id)}
            aria-label="Save for offline reading"
            className={`sg-touch px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold ${
              offlineFileIds.includes(file.id)
                ? "bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/30"
                : "border-[var(--border-card)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <HardDriveDownload className="w-4 h-4" />
            <span className="hidden sm:inline">
              {offlineFileIds.includes(file.id) ? "Saved Offline" : "Offline"}
            </span>
          </button>

          {!file.disable_download && (
            <a
              href={isExternalPdf ? file.url : `data:text/plain;charset=utf-8,${encodeURIComponent(pages.join("\n\n---\n\n"))}`}
              download={`${file.title.replace(/\s+/g, "_")}.${isExternalPdf ? "pdf" : "txt"}`}
              className="sg-touch px-3 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </a>
          )}
        </div>
      </div>

      {/* Document Viewport */}
      <div
        className={`flex-1 overflow-y-auto p-4 sm:p-8 flex flex-col items-center ${
          viewerNight ? "bg-[#111524] text-[#E6EAF5]" : "bg-[#E9EDF5] text-[#12172B]"
        }`}
      >
        {xpBanner && (
          <div className="mb-4 w-full max-w-3xl rounded-2xl bg-[var(--status-success-bg)] text-[var(--status-success)] px-4 py-3 text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            {xpBanner}
          </div>
        )}

        {file.type === "link" ? (
          <div className="sg-card w-full max-w-2xl p-8 text-center space-y-4">
            <p className="text-lg font-bold">{file.title}</p>
            <p className="text-sm text-[var(--text-secondary)]">{file.description}</p>
            <a
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold"
            >
              Open External Link
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : isExternalPdf ? (
          <iframe
            src={file.url}
            title={file.title}
            className="w-full max-w-4xl flex-1 min-h-[70vh] rounded-2xl border border-[var(--border-card)] bg-white"
          />
        ) : (
          <div
            style={{ fontSize: `${Math.round((zoom / 100) * 16)}px` }}
            className={`w-full max-w-3xl rounded-2xl border p-6 sm:p-10 shadow-sm whitespace-pre-wrap leading-relaxed ${
              viewerNight
                ? "bg-[#192038] border-[#2C3558] text-[#EDF1FC]"
                : "bg-white border-[#E4E8F2] text-[#12172B]"
            }`}
          >
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-current/10 text-xs font-bold opacity-60">
              <span>PAGE {page} OF {totalPages}</span>
              <span>REMEMBERS LAST PAGE</span>
            </div>
            {pages[page - 1]}
          </div>
        )}

        {/* Assignment Solved Sheet Submission (Phase 3) */}
        {(() => {
          const mySubmission = (db.submissions ?? []).find(
            (s) => s.file_id === file.id && s.user_id === currentUser?.id
          );
          const cat = db.categories.find((c) => c.id === file.category_id);
          const isAssignment =
            Boolean(file.deadline) || cat?.name.toLowerCase().includes("assign");
          if (!isAssignment && !mySubmission) return null;

          return (
            <div className="w-full max-w-3xl mt-6 sg-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-extrabold text-sm">Solved Sheet Submission</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Optionally upload a photo or PDF of your solved work for grading.
                  </p>
                </div>
                <label className="sg-touch px-4 py-2 rounded-xl border border-[var(--border-card)] hover:bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
                  {mySubmission ? "Re-upload Sheet" : "Upload Photo / PDF"}
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      submitAssignment(file.id, f.name, URL.createObjectURL(f));
                    }}
                  />
                </label>
              </div>
              {mySubmission && (
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span>File: {mySubmission.file_name}</span>
                    <span
                      className={
                        mySubmission.status === "checked"
                          ? "text-[var(--status-success)]"
                          : "text-[var(--accent-primary)]"
                      }
                    >
                      {mySubmission.status === "checked"
                        ? `Checked • ${mySubmission.marks ?? 0}/${mySubmission.max_marks}`
                        : "Submitted (Pending Review)"}
                    </span>
                  </div>
                  {mySubmission.feedback && (
                    <p className="text-[var(--text-secondary)]">
                      Feedback: {mySubmission.feedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* End-of-PDF Action Bar (Section 3 requirement) */}
        <div className="w-full max-w-3xl mt-6 sg-card p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span
              className={`px-3 py-1.5 rounded-full ${
                status === "opened"
                  ? "bg-[#E3E8FF] text-[#2B3FB8]"
                  : status === "completed"
                  ? "bg-[var(--status-success-bg)] text-[var(--status-success)]"
                  : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {status === "not_started"
                ? "Not Started"
                : status === "opened"
                ? "In Progress"
                : "Completed"}
            </span>
            <span className="text-[var(--text-secondary)]">→</span>
            <span className="text-[var(--text-secondary)]">
              {status === "completed" ? "Earned XP" : `Complete for +${file.points} XP`}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setReported(true)}
              className="sg-touch px-3.5 py-2.5 rounded-xl border border-[var(--border-card)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5"
            >
              <Flag className="w-4 h-4" />
              {reported ? "Reported" : "Report"}
            </button>
            <button
              onClick={handleMarkCompleted}
              className={`flex-1 sm:flex-initial sg-touch px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                status === "completed"
                  ? "bg-[var(--status-success)] text-white"
                  : "bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {status === "completed" ? "Completed" : "Mark as Completed"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
