"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  FolderPlus,
  GripVertical,
  Plus,
  UploadCloud,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import {
  FileDifficulty,
  FileType,
  FileVisibility,
  SUBJECT_COLORS,
  SubjectColorKey,
} from "@/types/school";

export function AdminSubjectsScreen() {
  const {
    db,
    effectiveAdminClassId,
    createSubject,
    updateSubject,
    reorderSubjects,
    createCategory,
    uploadFile,
    bulkUploadFiles,
    updateFile,
    duplicateFileToClass,
  } = useSchool();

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

  // Add Subject form
  const [newSubName, setNewSubName] = useState("");
  const [newSubColor, setNewSubColor] = useState<SubjectColorKey>("mathematics");

  // Add Category / Sub-folder form
  const [newCatName, setNewCatName] = useState("");
  const [newCatParentId, setNewCatParentId] = useState<string>("");

  // Upload File form
  const [fileTitle, setFileTitle] = useState("");
  const [fileDesc, setFileDesc] = useState("");
  const [fileType, setFileType] = useState<FileType>("pdf");
  const [fileUrl, setFileUrl] = useState("");
  const [fileChapter, setFileChapter] = useState("");
  const [filePoints, setFilePoints] = useState("25");
  const [fileDeadline, setFileDeadline] = useState("");
  const [fileDifficulty, setFileDifficulty] = useState<FileDifficulty>("medium");
  const [fileVisibility, setFileVisibility] = useState<FileVisibility>("visible");
  const [dragSubjectId, setDragSubjectId] = useState<string | null>(null);
  const [duplicateTargetClass, setDuplicateTargetClass] = useState<string>(
    db.classes.find((c) => c.id !== effectiveAdminClassId)?.id ?? ""
  );

  const catFiles = db.files.filter((f) => f.category_id === activeCatId);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim() || !effectiveAdminClassId) return;
    createSubject(effectiveAdminClassId, newSubName, newSubColor);
    setNewSubName("");
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !activeSubId) return;
    createCategory(activeSubId, newCatName, newCatParentId || null);
    setNewCatName("");
  };

  const handleUploadFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileTitle.trim() || !activeCatId) return;
    uploadFile({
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
    });
    setFileTitle("");
    setFileDesc("");
    setFileUrl("");
    setFileChapter("");
    setFileDeadline("");
  };

  const handleBulkFiles = (fileList: FileList | null) => {
    if (!fileList || !fileList.length || !activeCatId) return;
    const items = Array.from(fileList).map((f) => ({
      title: f.name.replace(/\.[^/.]+$/, ""),
      url: URL.createObjectURL(f),
      type: (f.type.startsWith("image/") ? "image" : "pdf") as FileType,
      points: 20,
    }));
    bulkUploadFiles(activeCatId, items);
  };

  const moveSubject = (index: number, dir: -1 | 1) => {
    if (!effectiveAdminClassId) return;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= subjects.length) return;
    const ids = subjects.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    reorderSubjects(effectiveAdminClassId, ids);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
          Content Management
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Manage Subjects, Categories & Files
        </h1>
      </div>

      {/* 1. Subjects Manager */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base">1. Subjects (Drag or use arrows to reorder)</h2>
        <form onSubmit={handleAddSubject} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="New subject name (e.g. Computer Science)"
            className="flex-1 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <select
            value={newSubColor}
            onChange={(e) => setNewSubColor(e.target.value as SubjectColorKey)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
          >
            {Object.entries(SUBJECT_COLORS).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Subject
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {subjects.map((sub, idx) => {
            const palette = SUBJECT_COLORS[sub.color] ?? SUBJECT_COLORS.mathematics;
            const selected = sub.id === activeSubId;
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
                  reorderSubjects(effectiveAdminClassId, ids);
                  setDragSubjectId(null);
                }}
                onClick={() => setSelectedSubId(sub.id)}
                className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  selected
                    ? "border-[var(--accent-primary)] bg-[var(--bg-subtle)]"
                    : "border-[var(--border-card)]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  <span
                    style={{ backgroundColor: palette.bg, color: palette.text }}
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                  />
                  <span className={`font-bold text-sm truncate ${sub.hidden ? "opacity-50 line-through" : ""}`}>
                    {sub.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => moveSubject(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-page)]"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => moveSubject(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-page)]"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => updateSubject(sub.id, { hidden: !sub.hidden })}
                    aria-label={sub.hidden ? "Show subject" : "Hide subject"}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-page)]"
                  >
                    {sub.hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Categories & Sub-folders */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <FolderPlus className="w-5 h-5 text-[var(--accent-primary)]" />
          2. Categories & Sub-folders
        </h2>
        <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="Category or folder name (e.g. 2025)"
            className="flex-1 sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <select
            value={newCatParentId}
            onChange={(e) => setNewCatParentId(e.target.value)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
          >
            <option value="">Top-level Category</option>
            {categories
              .filter((c) => c.parent_id === null)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  Inside: {c.name}
                </option>
              ))}
          </select>
          <button
            type="submit"
            className="sg-touch px-4 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold"
          >
            Add Folder
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const parent = cat.parent_id
              ? categories.find((p) => p.id === cat.parent_id)
              : null;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCatId(cat.id)}
                className={`sg-touch px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  cat.id === activeCatId
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-page)] border-[var(--border-card)] text-[var(--text-main)]"
                }`}
              >
                {parent ? `${parent.name} → ${cat.name}` : cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Upload & Bulk Upload Files */}
      <section className="sg-card p-5 space-y-4">
        <h2 className="font-extrabold text-base flex items-center gap-2">
          <FilePlus2 className="w-5 h-5 text-[var(--accent-primary)]" />
          3. Upload & Manage Files
        </h2>

        {/* Bulk Upload Dropzone */}
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleBulkFiles(e.dataTransfer.files);
          }}
          className="block rounded-2xl border-2 border-dashed border-[var(--border-card)] hover:border-[var(--accent-primary)] p-5 text-center cursor-pointer transition-colors"
        >
          <UploadCloud className="w-6 h-6 mx-auto text-[var(--accent-primary)] mb-1.5" />
          <p className="text-sm font-bold">Drag & drop PDFs or images here for Bulk Upload</p>
          <p className="text-xs text-[var(--text-secondary)]">Or click to select multiple files</p>
          <input
            type="file"
            multiple
            accept=".pdf,image/*"
            onChange={(e) => handleBulkFiles(e.target.files)}
            className="hidden"
          />
        </label>

        {/* Single File Form */}
        <form onSubmit={handleUploadFile} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <input
            type="text"
            required
            value={fileTitle}
            onChange={(e) => setFileTitle(e.target.value)}
            placeholder="File title"
            className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <input
            type="text"
            value={fileChapter}
            onChange={(e) => setFileChapter(e.target.value)}
            placeholder="Chapter / Topic (optional)"
            className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <select
            value={fileType}
            onChange={(e) => setFileType(e.target.value as FileType)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
          >
            <option value="pdf">PDF Document</option>
            <option value="image">Image</option>
            <option value="link">External Link</option>
          </select>
          <input
            type="text"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder="File URL (leave blank for demo preview)"
            className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <input
            type="number"
            min={0}
            value={filePoints}
            onChange={(e) => setFilePoints(e.target.value)}
            placeholder="XP Points"
            className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <input
            type="date"
            value={fileDeadline}
            onChange={(e) => setFileDeadline(e.target.value)}
            className="sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <select
            value={fileDifficulty}
            onChange={(e) => setFileDifficulty(e.target.value as FileDifficulty)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <select
            value={fileVisibility}
            onChange={(e) => setFileVisibility(e.target.value as FileVisibility)}
            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
          >
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
            <option value="archived">Archived</option>
          </select>
          <textarea
            rows={2}
            value={fileDesc}
            onChange={(e) => setFileDesc(e.target.value)}
            placeholder="Description / instructions (optional)"
            className="sm:col-span-2 p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
          />
          <button
            type="submit"
            className="sm:col-span-2 sg-touch rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold"
          >
            Add File to Selected Category
          </button>
        </form>

        {/* Existing Files in Selected Category */}
        <div className="space-y-2 pt-2">
          {catFiles.map((f) => (
            <div
              key={f.id}
              className="p-3.5 rounded-2xl border border-[var(--border-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{f.title}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {f.visibility.toUpperCase()} • {f.points} XP
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    updateFile(f.id, {
                      visibility: f.visibility === "visible" ? "hidden" : "visible",
                    })
                  }
                  className="sg-touch px-3 rounded-xl border border-[var(--border-card)] text-xs font-bold"
                >
                  {f.visibility === "visible" ? "Hide" : "Show"}
                </button>
                {duplicateTargetClass && (
                  <button
                    onClick={() => duplicateFileToClass(f.id, duplicateTargetClass)}
                    className="sg-touch px-3 rounded-xl border border-[var(--border-card)] text-xs font-bold flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
