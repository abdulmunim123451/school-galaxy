"use client";

import React, { useEffect, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Download,
  ExternalLink,
  Flag,
  HardDriveDownload,
  Minus,
  Moon,
  Plus,
  Sun,
  Upload,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { getOfflineCachedBlobUrl } from "@/lib/offlineCache";
import { ProgressBar } from "@/components/ui/GlassUI";

export function PdfViewerModal() {
  const { db, activeFileId } = useSchool();
  const file = db.files.find((f) => f.id === activeFileId) ?? null;
  if (!file) return null;
  return <PdfViewerModalInner key={file.id} fileId={file.id} />;
}

function PdfViewerModalInner({ fileId }: { fileId: string }) {
  const {
    db,
    currentUser,
    closeFileViewer,
    getFileProgress,
    updateFileProgress,
    markFileCompleted,
    toggleBookmark,
    getSignedFileUrl,
    offlineFileIds,
    toggleOfflineFile,
    submitAssignment,
  } = useSchool();

  const file = db.files.find((f) => f.id === fileId) ?? null;
  const progress = file ? getFileProgress(file.id) : undefined;

  const pages = file?.demo_pages?.length
    ? file.demo_pages
    : [`${file?.title ?? "Document"}\n\n${file?.description ?? "Study resource preview."}`];
  const totalPages = pages.length;

  const [page, setPage] = useState(() => Math.min(progress?.last_page ?? 1, totalPages));
  const [zoom, setZoom] = useState(100);
  const [viewerNight, setViewerNight] = useState(false);
  const [xpBanner, setXpBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [uploadingSubm, setUploadingSubm] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [reported, setReported] = useState(false);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    (async () => {
      if (currentUser && offlineFileIds.includes(file.id)) {
        const cached = await getOfflineCachedBlobUrl(currentUser.id, file.id);
        if (cached && !cancelled) {
          setResolvedUrl(cached);
          return;
        }
      }
      const signed = await getSignedFileUrl(file.url);
      if (!cancelled) setResolvedUrl(signed);
    })();
    return () => {
      cancelled = true;
    };
  }, [file, currentUser, offlineFileIds, getSignedFileUrl]);

  if (!file) return null;

  const cat = db.categories.find((c) => c.id === file.category_id);
  const sub = db.subjects.find((s) => s.id === cat?.subject_id);
  const status = progress?.status ?? "not_started";
  const effectiveUrl = resolvedUrl ?? file.url;
  const isRealMediaUrl =
    effectiveUrl.startsWith("http://") ||
    effectiveUrl.startsWith("https://") ||
    effectiveUrl.startsWith("blob:") ||
    effectiveUrl.startsWith("data:");

  const stepPercent = status === "completed" ? 100 : status === "opened" ? 65 : 25;

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    void updateFileProgress(file.id, {
      last_page: clamped,
      status: status === "completed" ? "completed" : "opened",
    });
  };

  const handleMarkCompleted = async () => {
    setCompleting(true);
    setActionError(null);
    const res = await markFileCompleted(file.id);
    setCompleting(false);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setXpBanner(
      res.xpAwarded > 0
        ? `Completed! +${res.xpAwarded} XP earned`
        : "Marked as Completed (XP already claimed)"
    );
  };

  const handleSubmissionUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploadingSubm(true);
    setActionError(null);
    const res = await submitAssignment(file.id, f.name, URL.createObjectURL(f), f);
    setUploadingSubm(false);
    if (!res.ok) setActionError(res.error ?? "Failed to upload submission.");
  };

  const mySubmission = (db.submissions ?? []).find(
    (s) => s.file_id === file.id && s.user_id === currentUser?.id
  );
  const isAssignment =
    Boolean(file.deadline) || cat?.name.toLowerCase().includes("assign");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={file.title}
      className="fixed inset-0 z-50 flex flex-col gray-space-bg pointer-events-auto"
    >
      {/* Top Row */}
      <header className="px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={closeFileViewer}
            aria-label="Back"
            className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--muted)] truncate">
              {sub?.name ?? "Subject"} · {cat?.name ?? "Category"}
            </p>
            <h2 className="font-display text-[18px] sm:text-[22px] font-bold truncate">
              {file.title}
            </h2>
          </div>
        </div>

        <span
          style={{ color: "#5EE1F5", background: "rgba(94,225,245,0.16)" }}
          className="px-3 py-1.5 rounded-[14px] text-[12px] font-bold shrink-0"
        >
          +{file.points} XP
        </span>
      </header>

      {/* Main Viewer Viewport */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-[136px] flex flex-col items-center gap-3">
        {xpBanner && (
          <div className="w-full max-w-3xl glass px-4 py-3 text-sm font-bold text-[var(--success)] flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            {xpBanner}
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="w-full max-w-3xl glass px-4 py-3 text-sm font-bold text-[var(--danger)]"
          >
            {actionError}
          </div>
        )}

        {/* Glass Frame containing White PDF Page */}
        <div className="glass w-full max-w-3xl p-3 sm:p-4 min-h-[470px] md:min-h-[540px] flex flex-col">
          {file.type === "link" ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
              <p className="font-display text-lg font-bold">{file.title}</p>
              <p className="text-sm text-[var(--muted)]">{file.description}</p>
              <a
                href={effectiveUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
              >
                Open External Link
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ) : file.type === "image" && isRealMediaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={effectiveUrl}
              alt={file.title}
              className="w-full flex-1 rounded-xl bg-white object-contain max-h-[65vh]"
            />
          ) : isRealMediaUrl ? (
            <iframe
              src={effectiveUrl}
              title={file.title}
              className="w-full flex-1 min-h-[450px] rounded-xl bg-white"
            />
          ) : (
            <div
              style={{ fontSize: `${Math.round((zoom / 100) * 15)}px` }}
              className={`flex-1 rounded-[14px] p-5 sm:p-8 whitespace-pre-wrap leading-relaxed ${
                viewerNight
                  ? "bg-[#141720] text-[#F4F6FF] border border-white/10"
                  : "bg-white text-[#12172B]"
              }`}
            >
              {pages[page - 1]}
            </div>
          )}
        </div>

        {/* Tool Row */}
        <div className="w-full max-w-3xl flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setZoom((z) => Math.max(75, z - 15))}
              aria-label="Zoom out"
              className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.min(160, z + 15))}
              aria-label="Zoom in"
              className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
              className="glass w-9 h-9 rounded-[10px] flex items-center justify-center disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[13px] font-bold text-[var(--text)] px-1">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
              className="glass w-9 h-9 rounded-[10px] flex items-center justify-center disabled:opacity-40 rotate-180"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewerNight((n) => !n)}
              aria-label="Toggle reader night mode"
              className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center"
            >
              {viewerNight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => void toggleBookmark(file.id)}
              aria-label="Bookmark file"
              className={`glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center ${
                progress?.bookmarked ? "text-[var(--accent)] border-[var(--accent)]" : ""
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>
            {!file.disable_download && (
              <>
                <button
                  onClick={() => void toggleOfflineFile(file.id)}
                  aria-label="Save for offline reading"
                  className={`glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center ${
                    offlineFileIds.includes(file.id) ? "text-[var(--success)]" : ""
                  }`}
                >
                  <HardDriveDownload className="w-4 h-4" />
                </button>
                <a
                  href={
                    isRealMediaUrl
                      ? effectiveUrl
                      : `data:text/plain;charset=utf-8,${encodeURIComponent(
                          pages.join("\n\n---\n\n")
                        )}`
                  }
                  download={`${file.title.replace(/\s+/g, "_")}.${
                    isRealMediaUrl ? "pdf" : "txt"
                  }`}
                  aria-label="Download file"
                  className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center"
                >
                  <Download className="w-4 h-4" />
                </a>
              </>
            )}
            <button
              onClick={() => setReported(true)}
              aria-label="Report file"
              className={`glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center ${
                reported ? "text-[var(--warning)]" : ""
              }`}
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Assignment Solved Sheet Submission */}
        {(isAssignment || mySubmission) && (
          <div className="glass w-full max-w-3xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display text-[15px] font-bold">Solved Sheet Submission</p>
                <p className="text-[12px] text-[var(--muted)]">
                  Upload a photo or PDF of your solved work (max 15 MB).
                </p>
              </div>
              <label className="btn-secondary px-4 py-2 text-xs flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[var(--accent)]" />
                {uploadingSubm
                  ? "Uploading..."
                  : mySubmission
                  ? "Re-upload Sheet"
                  : "Upload Photo / PDF"}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  disabled={uploadingSubm}
                  className="hidden"
                  onChange={handleSubmissionUpload}
                />
              </label>
            </div>
            {mySubmission && (
              <div className="p-3 rounded-xl bg-white/5 border border-[var(--divider)] text-xs space-y-1">
                <div className="flex items-center justify-between font-bold">
                  <span>{mySubmission.file_name}</span>
                  <span
                    className={
                      mySubmission.status === "checked"
                        ? "text-[var(--success)]"
                        : "text-[var(--accent)]"
                    }
                  >
                    {mySubmission.status === "checked"
                      ? `Checked · ${mySubmission.marks ?? 0}/${mySubmission.max_marks}`
                      : "Submitted"}
                  </span>
                </div>
                {mySubmission.feedback && (
                  <p className="text-[var(--muted)]">Feedback: {mySubmission.feedback}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Floating Glass Panel */}
      <div
        style={{ borderRadius: "var(--radius-tabbar)" }}
        className="fixed left-3 right-3 bottom-[14px] max-w-3xl mx-auto glass p-4 space-y-3"
      >
        <div className="flex items-center justify-between text-[12px] font-bold">
          <span className={status === "not_started" ? "text-[var(--accent)]" : "text-[var(--muted)]"}>
            Opened
          </span>
          <span className={status === "opened" ? "text-[var(--accent)]" : "text-[var(--muted)]"}>
            In progress
          </span>
          <span className={status === "completed" ? "text-[var(--accent)]" : "text-[var(--muted)]"}>
            Completed
          </span>
        </div>
        <ProgressBar percent={stepPercent} />
        <button
          onClick={handleMarkCompleted}
          disabled={completing}
          className="btn-primary w-full py-3.5 text-[15px] flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <CheckCircle2 className="w-5 h-5" />
          {completing
            ? "Saving..."
            : status === "completed"
            ? "Completed"
            : "Mark as Completed"}
        </button>
      </div>
    </div>
  );
}
