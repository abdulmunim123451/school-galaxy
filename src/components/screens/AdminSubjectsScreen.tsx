"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  Copy,
  Folder,
  FolderPlus,
  GripVertical,
  Plus,
  UploadCloud,
  X,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import {
  FileDifficulty,
  FileType,
  FileVisibility,
  SUBJECT_COLORS,
  SubjectColorKey,
} from "@/types/school";
import { SubjectOrb, ToggleSwitch } from "@/components/ui/GlassUI";

export function AdminSubjectsScreen() {
  const {
    db,
    effectiveAdminClassId,
    setActiveScreen,
    createSubject,
    updateSubject,
    reorderSubjects,
    createCategory,
    uploadFile,
    bulkUploadFiles,
    updateFile,
    duplicateFileToClass,
  } = useSchool();

  const cls = db.classes.find((c) => c.id === effectiveAdminClassId);
  const subjects = useMemo(
    () =>
      db.subjects
        .filter((s) => s.class_id === effectiveAdminClassId)
        .sort((a, b) => a.order - b.order),
    [db.subjects, effectiveAdminClassId]
  );

  const [selectedSubId, setSelectedSubId] = useState<string>(subjects[0]?.id ?? "");
  const activeSubId = subjects.some((s) => s.id === selectedSubId)
    ? selectedSubId
    : subjects[0]?.id ?? "";
  const activeSubject = subjects.find((s) => s.id === activeSubId) ?? null;

  const categories = useMemo(
    () =>
      db.categories
        .filter((c) => c.subject_id === activeSubId)
        .sort((a, b) => a.order - b.order),
    [db.categories, activeSubId]
  );

  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id ?? "");
  const activeCatId = categories.some((c) => c.id === selectedCatId)
    ? selectedCatId
    : categories[0]?.id ?? "";

  const [reorderMode, setReorderMode] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [showFileManager, setShowFileManager] = useState(false);

  const [newSubName, setNewSubName] = useState("");
  const [newSubColor, setNewSubColor] = useState<SubjectColorKey>("mathematics");

  const [newCatName, setNewCatName] = useState("");
  const [newCatParentId, setNewCatParentId] = useState("");

  const [fileTitle, setFileTitle] = useState("");
  const [fileDesc, setFileDesc] = useState("");
  const [fileType, setFileType] = useState<FileType>("pdf");
  const [fileUrl, setFileUrl] = useState("");
  const [fileChapter, setFileChapter] = useState("");
  const [filePoints, setFilePoints] = useState("25");
  const [fileDeadline, setFileDeadline] = useState("");
  const [fileDifficulty, setFileDifficulty] = useState<FileDifficulty>("medium");
  const [fileVisibility, setFileVisibility] = useState<FileVisibility>("visible");
  const [localUploadFile, setLocalUploadFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileErrorMsg, setFileErrorMsg] = useState<string | null>(null);
  const [fileSavedMsg, setFileSavedMsg] = useState<string | null>(null);

  const [dragSubjectId, setDragSubjectId] = useState<string | null>(null);
  const [duplicateTargetClass] = useState<string>(
    db.classes.find((c) => c.id !== effectiveAdminClassId)?.id ?? ""
  );

  const catFiles = db.files.filter((f) => f.category_id === activeCatId);
  const topCategories = categories.filter((c) => c.parent_id === null);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim() || !effectiveAdminClassId) return;
    await createSubject(effectiveAdminClassId, newSubName, newSubColor);
    setNewSubName("");
    setShowAddSubject(false);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !activeSubId) return;
    await createCategory(activeSubId, newCatName, newCatParentId || null);
    setNewCatName("");
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileTitle.trim() || !activeCatId) return;
    setUploadingFile(true);
    setFileErrorMsg(null);
    const res = await uploadFile({
      category_id: activeCatId,
      title: fileTitle.trim(),
      description: fileDesc.trim() || undefined,
      type: fileType,
      url: fileUrl.trim() || `demo://${Date.now()}`,
      tags: [],
      chapter: fileChapter.trim() || undefined,
      difficulty: fileDifficulty,
      deadline: fileDeadline ? new Date(fileDeadline).toISOString() : undefined,
      points: parseInt(filePoints, 10) || 20,
      visibility: fileVisibility,
      localFile: localUploadFile ?? undefined,
      subjectId: activeSubId,
      classId: effectiveAdminClassId ?? undefined,
    });
    setUploadingFile(false);
    if (!res.ok) {
      setFileErrorMsg(res.error ?? "Failed to upload file.");
      return;
    }
    setFileSavedMsg(`Added "${fileTitle.trim()}"`);
    setFileTitle("");
    setFileDesc("");
    setFileUrl("");
    setFileChapter("");
    setFileDeadline("");
    setLocalUploadFile(null);
    setTimeout(() => setFileSavedMsg(null), 2500);
  };

  const handleBulkFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length || !activeCatId) return;
    setUploadingFile(true);
    setFileErrorMsg(null);
    const items = Array.from(fileList).map((f) => ({
      title: f.name.replace(/\.[^/.]+$/, ""),
      url: URL.createObjectURL(f),
      type: (f.type.startsWith("image/") ? "image" : "pdf") as FileType,
      points: 20,
      localFile: f,
    }));
    const res = await bulkUploadFiles(
      activeCatId,
      items,
      activeSubId,
      effectiveAdminClassId ?? undefined
    );
    setUploadingFile(false);
    if (!res.ok) {
      setFileErrorMsg(res.error ?? "Bulk upload failed.");
      return;
    }
    setFileSavedMsg(`Uploaded ${items.length} file(s)`);
    setTimeout(() => setFileSavedMsg(null), 2500);
  };

  const moveSubject = (index: number, dir: -1 | 1) => {
    if (!effectiveAdminClassId) return;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= subjects.length) return;
    const ids = subjects.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    void reorderSubjects(effectiveAdminClassId, ids);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setActiveScreen("admin_dashboard")}
          aria-label="Back to Admin Dashboard"
          className="glass glass-interactive w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <p className="text-[12px] text-[var(--muted)]">{cls?.name ?? "Class"}</p>
          <h1 className="font-display text-[26px] md:text-[28px] font-bold">Manage subjects</h1>
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setShowAddSubject(true)}
          className="btn-primary px-4 text-[13px] sm:text-[14px] flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Add subject
        </button>
        <button
          onClick={() => setReorderMode((r) => !r)}
          className="btn-secondary px-4 text-[13px] sm:text-[14px]"
        >
          {reorderMode ? "Done reordering" : "Reorder"}
        </button>
      </div>

      {fileSavedMsg && (
        <div className="glass px-4 py-2.5 text-xs font-bold text-[var(--success)]">
          {fileSavedMsg}
        </div>
      )}
      {fileErrorMsg && (
        <div role="alert" className="glass px-4 py-2.5 text-xs font-bold text-[var(--danger)]">
          {fileErrorMsg}
        </div>
      )}

      {/* Subject Rows */}
      <div className="space-y-2.5">
        {subjects.map((sub, idx) => {
          const subCats = db.categories.filter((c) => c.subject_id === sub.id);
          const fileCount = db.files.filter((f) =>
            subCats.some((c) => c.id === f.category_id)
          ).length;
          const isSelected = sub.id === activeSubId;

          return (
            <div
              key={sub.id}
              draggable
              onDragStart={() => setDragSubjectId(sub.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (!dragSubjectId || dragSubjectId === sub.id || !effectiveAdminClassId) return;
                const ids = subjects.map((s) => s.id);
                const from = ids.indexOf(dragSubjectId);
                const to = ids.indexOf(sub.id);
                if (from === -1 || to === -1) return;
                const [moved] = ids.splice(from, 1);
                ids.splice(to, 0, moved);
                void reorderSubjects(effectiveAdminClassId, ids);
                setDragSubjectId(null);
              }}
              onClick={() => {
                setSelectedSubId(sub.id);
                setShowFileManager(true);
              }}
              className={`${
                isSelected ? "glass-selected" : "glass"
              } glass-interactive px-4 py-3.5 cursor-pointer flex items-center justify-between gap-3 ${
                sub.hidden ? "opacity-70" : ""
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <GripVertical
                  aria-hidden="true"
                  className="w-4 h-4 text-[var(--muted)] shrink-0"
                />
                <SubjectOrb color={sub.color} size={38} />
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold truncate">{sub.name}</p>
                  <p className="text-[12px] text-[var(--muted)]">
                    {fileCount} files · {sub.hidden ? "Hidden" : "Visible"}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-2 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {reorderMode ? (
                  <>
                    <button
                      onClick={() => moveSubject(idx, -1)}
                      aria-label={`Move ${sub.name} up`}
                      className="glass w-9 h-9 rounded-xl flex items-center justify-center"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveSubject(idx, 1)}
                      aria-label={`Move ${sub.name} down`}
                      className="glass w-9 h-9 rounded-xl flex items-center justify-center"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <ToggleSwitch
                    checked={!sub.hidden}
                    onChange={() => void updateSubject(sub.id, { hidden: !sub.hidden })}
                    label={`Toggle visibility for ${sub.name}`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Dashed Cyan-Bordered Glass Drop Zone */}
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleBulkFiles(e.dataTransfer.files);
        }}
        style={{ border: "1.5px dashed rgba(94,225,245,0.55)" }}
        className="glass block p-6 text-center cursor-pointer hover:border-[var(--accent)] transition-colors"
      >
        <UploadCloud className="w-7 h-7 mx-auto text-[var(--accent)] mb-2" />
        <p className="font-display text-[15px] font-bold">
          {uploadingFile ? "Uploading files..." : "Drop PDFs here to upload"}
        </p>
        <p className="text-[12px] text-[var(--muted)] mt-0.5">
          or tap to choose files · bulk upload supported
          {activeSubject ? ` (into ${activeSubject.name})` : ""}
        </p>
        <input
          type="file"
          multiple
          accept=".pdf,image/*"
          disabled={uploadingFile}
          onChange={(e) => void handleBulkFiles(e.target.files)}
          className="hidden"
        />
      </label>

      {/* Categories & File Manager Drawer / Section */}
      <section className="glass p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[16px] font-bold">
              {activeSubject?.name ?? "Subject"} — Categories & Files
            </h2>
            <p className="text-[12px] text-[var(--muted)]">
              Select a category or sub-folder to add files, hide, or copy to another class.
            </p>
          </div>
          <button
            onClick={() => setShowFileManager((v) => !v)}
            className="btn-secondary px-3.5 text-xs"
          >
            {showFileManager ? "Hide Details" : "Manage Files & Folders"}
          </button>
        </div>

        {showFileManager && (
          <div className="space-y-5 pt-2 border-t border-[var(--divider)]">
            {/* Folder Pills + New Folder */}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const parent = cat.parent_id
                    ? categories.find((p) => p.id === cat.parent_id)
                    : null;
                  const active = cat.id === activeCatId;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCatId(cat.id)}
                      style={
                        active
                          ? {
                              background: "rgba(139,124,255,0.5)",
                              border: "1px solid rgba(139,124,255,0.8)",
                            }
                          : undefined
                      }
                      className={`px-3.5 py-2 rounded-[14px] text-xs font-bold flex items-center gap-1.5 ${
                        active ? "text-[var(--text)]" : "glass text-[var(--muted)]"
                      }`}
                    >
                      <Folder className="w-3.5 h-3.5" />
                      {parent ? `${parent.name} › ${cat.name}` : cat.name}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category or sub-folder (e.g. 2025)"
                  className="glass-input flex-1 px-3.5 text-xs"
                />
                <select
                  value={newCatParentId}
                  onChange={(e) => setNewCatParentId(e.target.value)}
                  className="glass-input px-3 text-xs font-bold"
                >
                  <option value="">Top-level Category</option>
                  {topCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Inside: {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn-secondary px-4 text-xs flex items-center justify-center gap-1.5"
                >
                  <FolderPlus className="w-4 h-4" />
                  Add Folder
                </button>
              </form>
            </div>

            {/* Single File Upload Form */}
            <form onSubmit={handleUploadFile} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder="File title *"
                className="glass-input px-3.5 text-xs"
              />
              <input
                type="text"
                value={fileChapter}
                onChange={(e) => setFileChapter(e.target.value)}
                placeholder="Chapter / Topic"
                className="glass-input px-3.5 text-xs"
              />
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as FileType)}
                className="glass-input px-3 text-xs font-bold"
              >
                <option value="pdf">PDF Document</option>
                <option value="image">Image</option>
                <option value="link">External Link</option>
              </select>
              <input
                type="number"
                min={0}
                value={filePoints}
                onChange={(e) => setFilePoints(e.target.value)}
                placeholder="XP Points"
                className="glass-input px-3.5 text-xs font-bold"
              />
              <input
                type="date"
                value={fileDeadline}
                onChange={(e) => setFileDeadline(e.target.value)}
                className="glass-input px-3.5 text-xs"
              />
              <select
                value={fileDifficulty}
                onChange={(e) => setFileDifficulty(e.target.value as FileDifficulty)}
                className="glass-input px-3 text-xs font-bold"
              >
                <option value="easy">Beginner</option>
                <option value="medium">Medium</option>
                <option value="hard">Advanced</option>
              </select>
              <select
                value={fileVisibility}
                onChange={(e) => setFileVisibility(e.target.value as FileVisibility)}
                className="glass-input px-3 text-xs font-bold"
              >
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
                <option value="archived">Archived</option>
              </select>
              <input
                type="text"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="Or external URL"
                className="glass-input px-3.5 text-xs"
              />
              <div className="sm:col-span-2">
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setLocalUploadFile(f);
                    if (f && !fileTitle.trim()) {
                      setFileTitle(f.name.replace(/\.[^/.]+$/, ""));
                    }
                  }}
                  className="w-full text-xs text-[var(--muted)] file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-white/10 file:text-[var(--text)]"
                />
              </div>
              <textarea
                rows={2}
                value={fileDesc}
                onChange={(e) => setFileDesc(e.target.value)}
                placeholder="Description / instructions..."
                className="glass-input sm:col-span-2 p-3 text-xs"
              />
              <button
                type="submit"
                disabled={uploadingFile}
                className="btn-primary sm:col-span-2 text-xs"
              >
                {uploadingFile ? "Uploading..." : "Add File to Selected Category"}
              </button>
            </form>

            {/* Files List */}
            <div className="divide-y divide-[var(--divider)]">
              {catFiles.map((f) => (
                <div
                  key={f.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[14px] truncate">{f.title}</p>
                    <p className="text-[12px] text-[var(--muted)]">
                      {f.visibility.toUpperCase()} · +{f.points} XP
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        void updateFile(f.id, {
                          visibility: f.visibility === "visible" ? "hidden" : "visible",
                        })
                      }
                      className="btn-secondary px-3 min-h-[36px] text-xs"
                    >
                      {f.visibility === "visible" ? "Hide" : "Show"}
                    </button>
                    {duplicateTargetClass && (
                      <button
                        onClick={() => void duplicateFileToClass(f.id, duplicateTargetClass)}
                        className="btn-secondary px-3 min-h-[36px] text-xs flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Add Subject Modal */}
      {showAddSubject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="glass w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Add Subject</h3>
              <button
                onClick={() => setShowAddSubject(false)}
                aria-label="Close"
                className="glass w-9 h-9 rounded-xl flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubject} className="space-y-3">
              <input
                type="text"
                required
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="Subject name (e.g. Computer Science)"
                className="glass-input w-full px-3.5 text-sm"
              />
              <select
                value={newSubColor}
                onChange={(e) => setNewSubColor(e.target.value as SubjectColorKey)}
                className="glass-input w-full px-3 text-xs font-bold"
              >
                {Object.entries(SUBJECT_COLORS).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary w-full text-sm">
                Create Subject
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
