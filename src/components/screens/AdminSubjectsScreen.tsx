"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Folder,
  FolderPlus,
  GripVertical,
  Layers,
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

type ManagerTab = "subjects" | "categories" | "files";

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

  const [activeTab, setActiveTab] = useState<ManagerTab>("files");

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
  const activeCategory = categories.find((c) => c.id === activeCatId) ?? null;
  const activeParentCat = activeCategory?.parent_id
    ? categories.find((c) => c.id === activeCategory.parent_id) ?? null
    : null;

  // Add Subject form
  const [newSubName, setNewSubName] = useState("");
  const [newSubColor, setNewSubColor] = useState<SubjectColorKey>("mathematics");

  // Add Category / Sub-folder form
  const [newCatName, setNewCatName] = useState("");
  const [newCatParentId, setNewCatParentId] = useState<string>("");
  const [catSavedMsg, setCatSavedMsg] = useState<string | null>(null);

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
  const [fileSavedMsg, setFileSavedMsg] = useState<string | null>(null);

  const [dragSubjectId, setDragSubjectId] = useState<string | null>(null);
  const [duplicateTargetClass] = useState<string>(
    db.classes.find((c) => c.id !== effectiveAdminClassId)?.id ?? ""
  );

  const catFiles = db.files.filter((f) => f.category_id === activeCatId);
  const topCategories = categories.filter((c) => c.parent_id === null);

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
    setCatSavedMsg(`Added "${newCatName.trim()}"`);
    setNewCatName("");
    setTimeout(() => setCatSavedMsg(null), 2500);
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
    setFileSavedMsg(`Added "${fileTitle.trim()}"`);
    setFileTitle("");
    setFileDesc("");
    setFileUrl("");
    setFileChapter("");
    setFileDeadline("");
    setTimeout(() => setFileSavedMsg(null), 2500);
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
    reorderSubjects(effectiveAdminClassId, ids);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
          Content Management
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Subjects, Categories & Files
        </h1>
      </div>

      {/* Clear Context Selector Bar */}
      <div className="sg-card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--text-secondary)]">
            1. Active Subject
          </label>
          <select
            value={activeSubId}
            onChange={(e) => setSelectedSubId(e.target.value)}
            className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.hidden ? "(Hidden)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[var(--text-secondary)]">
            2. Active Category / Folder
          </label>
          <select
            value={activeCatId}
            onChange={(e) => setSelectedCatId(e.target.value)}
            className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold"
          >
            {categories.map((c) => {
              const parent = c.parent_id
                ? categories.find((p) => p.id === c.parent_id)
                : null;
              return (
                <option key={c.id} value={c.id}>
                  {parent ? `${parent.name} → ${c.name}` : c.name}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Clean 3-Tab Switcher */}
      <div className="grid grid-cols-3 p-1 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)]">
        <button
          onClick={() => setActiveTab("files")}
          className={`sg-touch rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            activeTab === "files"
              ? "bg-[var(--accent-primary)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          }`}
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          <span>Add Files</span>
        </button>
        <button
          onClick={() => setActiveTab("categories")}
          className={`sg-touch rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            activeTab === "categories"
              ? "bg-[var(--accent-primary)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          }`}
        >
          <FolderPlus className="w-4 h-4 shrink-0" />
          <span>Categories</span>
        </button>
        <button
          onClick={() => setActiveTab("subjects")}
          className={`sg-touch rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
            activeTab === "subjects"
              ? "bg-[var(--accent-primary)] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Subjects</span>
        </button>
      </div>

      {/* TAB 1: ADD & MANAGE FILES */}
      {activeTab === "files" && (
        <div className="space-y-5">
          {/* Destination Banner */}
          <div className="rounded-2xl bg-[#E3E8FF]/60 border border-[#3451F5]/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#2B3FB8]">
              Adding files to: {activeSubject?.name ?? "Subject"} →{" "}
              {activeParentCat ? `${activeParentCat.name} → ` : ""}
              {activeCategory?.name ?? "Category"}
            </span>
            {fileSavedMsg && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)] text-xs font-bold">
                {fileSavedMsg}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Single File Form */}
            <section className="sg-card p-5 space-y-4">
              <h2 className="font-extrabold text-base">Add a File or Link</h2>
              <form onSubmit={handleUploadFile} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={fileTitle}
                    onChange={(e) => setFileTitle(e.target.value)}
                    placeholder="e.g. Chapter 5 Algebra Worksheet"
                    className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      File Type
                    </label>
                    <select
                      value={fileType}
                      onChange={(e) => setFileType(e.target.value as FileType)}
                      className="w-full sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                    >
                      <option value="pdf">PDF Document</option>
                      <option value="image">Image</option>
                      <option value="link">External Link</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      XP Points
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={filePoints}
                      onChange={(e) => setFilePoints(e.target.value)}
                      className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    File URL (Optional — leave blank for demo preview)
                  </label>
                  <input
                    type="text"
                    value={fileUrl}
                    onChange={(e) => setFileUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Chapter / Topic
                    </label>
                    <input
                      type="text"
                      value={fileChapter}
                      onChange={(e) => setFileChapter(e.target.value)}
                      placeholder="e.g. Chapter 5"
                      className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Deadline (Optional)
                    </label>
                    <input
                      type="date"
                      value={fileDeadline}
                      onChange={(e) => setFileDeadline(e.target.value)}
                      className="w-full sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Difficulty
                    </label>
                    <select
                      value={fileDifficulty}
                      onChange={(e) => setFileDifficulty(e.target.value as FileDifficulty)}
                      className="w-full sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[var(--text-secondary)]">
                      Visibility
                    </label>
                    <select
                      value={fileVisibility}
                      onChange={(e) => setFileVisibility(e.target.value as FileVisibility)}
                      className="w-full sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                    >
                      <option value="visible">Visible to Students</option>
                      <option value="hidden">Hidden</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--text-secondary)]">
                    Description / Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={fileDesc}
                    onChange={(e) => setFileDesc(e.target.value)}
                    placeholder="Short instructions for students..."
                    className="w-full p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                  />
                </div>

                <button
                  type="submit"
                  className="sg-touch w-full rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add File to {activeCategory?.name ?? "Category"}
                </button>
              </form>
            </section>

            {/* Bulk Upload + Existing Files */}
            <div className="space-y-5">
              <section className="sg-card p-5 space-y-3">
                <h2 className="font-extrabold text-base">Bulk Upload</h2>
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleBulkFiles(e.dataTransfer.files);
                  }}
                  className="block rounded-2xl border-2 border-dashed border-[var(--border-card)] hover:border-[var(--accent-primary)] p-6 text-center cursor-pointer transition-colors"
                >
                  <UploadCloud className="w-7 h-7 mx-auto text-[var(--accent-primary)] mb-2" />
                  <p className="text-sm font-bold">Drop multiple PDFs or images here</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Or click to browse files from your device
                  </p>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,image/*"
                    onChange={(e) => handleBulkFiles(e.target.files)}
                    className="hidden"
                  />
                </label>
              </section>

              <section className="sg-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-base">
                    Files in {activeCategory?.name ?? "Category"} ({catFiles.length})
                  </h2>
                </div>

                {catFiles.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] py-4 text-center">
                    No files in this folder yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {catFiles.map((f) => (
                      <div
                        key={f.id}
                        className="p-3.5 rounded-2xl border border-[var(--border-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{f.title}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {f.visibility.toUpperCase()} • +{f.points} XP
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() =>
                              updateFile(f.id, {
                                visibility: f.visibility === "visible" ? "hidden" : "visible",
                              })
                            }
                            className="sg-touch px-3 rounded-xl border border-[var(--border-card)] text-xs font-bold hover:bg-[var(--bg-subtle)]"
                          >
                            {f.visibility === "visible" ? "Hide" : "Show"}
                          </button>
                          {duplicateTargetClass && (
                            <button
                              onClick={() => duplicateFileToClass(f.id, duplicateTargetClass)}
                              className="sg-touch px-3 rounded-xl border border-[var(--border-card)] text-xs font-bold flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES & SUB-FOLDERS */}
      {activeTab === "categories" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="sg-card p-5 space-y-4 lg:col-span-1 self-start">
            <h2 className="font-extrabold text-base">Create Category or Sub-folder</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Adding inside <span className="font-bold text-[var(--text-main)]">{activeSubject?.name}</span>
            </p>
            {catSavedMsg && (
              <div className="rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success)] px-3 py-2 text-xs font-bold">
                {catSavedMsg}
              </div>
            )}
            <form onSubmit={handleAddCategory} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  Folder Name *
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. 2025 or Chapter 1"
                  className="w-full sg-touch px-3.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-sm font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[var(--text-secondary)]">
                  Location
                </label>
                <select
                  value={newCatParentId}
                  onChange={(e) => setNewCatParentId(e.target.value)}
                  className="w-full sg-touch px-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] text-xs font-bold"
                >
                  <option value="">Top-level Category</option>
                  {topCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Sub-folder inside: {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="sg-touch w-full rounded-xl bg-[var(--accent-primary)] text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <FolderPlus className="w-4 h-4" />
                Create Folder
              </button>
            </form>
          </section>

          <section className="sg-card p-5 space-y-4 lg:col-span-2">
            <h2 className="font-extrabold text-base">
              Folders in {activeSubject?.name ?? "Subject"}
            </h2>
            <div className="space-y-3">
              {topCategories.map((cat) => {
                const subFolders = categories.filter((c) => c.parent_id === cat.id);
                const count = db.files.filter((f) => f.category_id === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="p-4 rounded-2xl border border-[var(--border-card)] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Folder className="w-5 h-5 text-[var(--accent-primary)]" />
                        <div>
                          <p className="font-bold text-sm">{cat.name}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {count} {count === 1 ? "file" : "files"}
                            {subFolders.length > 0 ? ` • ${subFolders.length} sub-folders` : ""}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedCatId(cat.id);
                          setActiveTab("files");
                        }}
                        className="sg-touch px-3 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--accent-primary)] hover:text-white text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        Add Files
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {subFolders.length > 0 && (
                      <div className="pl-7 flex flex-wrap gap-2">
                        {subFolders.map((sf) => {
                          const sfCount = db.files.filter((f) => f.category_id === sf.id).length;
                          return (
                            <button
                              key={sf.id}
                              onClick={() => {
                                setSelectedCatId(sf.id);
                                setActiveTab("files");
                              }}
                              className="px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-page)] hover:border-[var(--accent-primary)] text-xs font-bold flex items-center gap-1.5"
                            >
                              <Folder className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                              {sf.name} ({sfCount})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: SUBJECTS */}
      {activeTab === "subjects" && (
        <section className="sg-card p-5 space-y-4">
          <h2 className="font-extrabold text-base">Manage Subjects (Drag or use arrows to reorder)</h2>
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
                    <span
                      className={`font-bold text-sm truncate ${
                        sub.hidden ? "opacity-50 line-through" : ""
                      }`}
                    >
                      {sub.name}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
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
      )}
    </div>
  );
}
