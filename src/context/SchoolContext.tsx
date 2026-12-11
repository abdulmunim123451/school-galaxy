"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { DemoDatabase, INITIAL_DEMO_DB } from "@/data/seed";
import {
  Announcement,
  AnnouncementPriority,
  AppScreen,
  Category,
  DEFAULT_CATEGORY_NAMES,
  FileDifficulty,
  FileProgress,
  FileType,
  FileVisibility,
  ProgressStatus,
  SchoolClass,
  StudyFile,
  Subject,
  SubjectColorKey,
  User,
  UserRole,
  getLevelForXp,
} from "@/types/school";
import { isSupabaseConfigured, getSupabaseClient } from "@/lib/supabase/client";

const STORAGE_KEY = "school_galaxy_demo_db_v1";
const AUTH_USER_KEY = "school_galaxy_current_user_id_v1";
const DARK_MODE_KEY = "school_galaxy_dark_mode_v1";
const OFFLINE_FILES_KEY = "school_galaxy_offline_files_v1";

interface SchoolContextValue {
  db: DemoDatabase;
  currentUser: User | null;
  isSupabaseMode: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;

  // Navigation
  activeScreen: AppScreen;
  setActiveScreen: (screen: AppScreen) => void;
  selectedSubjectId: string | null;
  openSubject: (subjectId: string) => void;
  selectedCategoryId: string | null;
  openCategory: (categoryId: string) => void;
  activeFileId: string | null;
  openFileViewer: (fileId: string) => void;
  closeFileViewer: () => void;

  // Owner "View as admin"
  viewAsAdminClassId: string | null;
  enterViewAsAdmin: (classId: string) => void;
  exitViewAsAdmin: () => void;
  effectiveAdminClassId: string | null;

  // Auth
  loginAsDemoUser: (userId: string) => void;
  loginWithCredentials: (email: string) => { ok: boolean; error?: string };
  signupWithClassCode: (input: {
    name: string;
    email: string;
    studentId?: string;
    classCode: string;
  }) => { ok: boolean; error?: string };
  logout: () => void;
  resetDemoData: () => void;

  // Student Progress & PDF Tracking
  getFileProgress: (fileId: string, userId?: string) => FileProgress | undefined;
  updateFileProgress: (
    fileId: string,
    patch: Partial<Pick<FileProgress, "status" | "last_page" | "time_spent" | "bookmarked">>
  ) => void;
  markFileCompleted: (fileId: string) => number; // returns XP awarded (0 if already awarded)
  toggleBookmark: (fileId: string) => void;

  // Class Admin Actions (Screens 11 & 12)
  approveStudent: (userId: string) => void;
  rejectOrBanStudent: (userId: string) => void;
  createSubject: (classId: string, name: string, color: SubjectColorKey) => void;
  updateSubject: (subjectId: string, patch: Partial<Pick<Subject, "name" | "color" | "hidden" | "order">>) => void;
  reorderSubjects: (classId: string, orderedIds: string[]) => void;
  createCategory: (subjectId: string, name: string, parentId?: string | null) => void;
  uploadFile: (input: {
    category_id: string;
    title: string;
    description?: string;
    type: FileType;
    url: string;
    tags: string[];
    chapter?: string;
    year?: number;
    difficulty?: FileDifficulty;
    deadline?: string;
    points: number;
    visibility: FileVisibility;
    disable_download?: boolean;
  }) => void;
  bulkUploadFiles: (
    categoryId: string,
    items: Array<{ title: string; url: string; type: FileType; points?: number }>
  ) => void;
  updateFile: (fileId: string, patch: Partial<StudyFile>) => void;
  duplicateFileToClass: (fileId: string, targetClassId: string) => void;
  postAnnouncement: (input: {
    scope: "school" | "class";
    class_id: string | null;
    title: string;
    body: string;
    priority: AnnouncementPriority;
    pinned: boolean;
    expires_at?: string;
  }) => void;
  setDailyGoal: (classId: string | null, target: number) => void;

  // Owner Actions (Screen 16)
  createClass: (name: string, code: string) => { ok: boolean; error?: string };
  deleteClass: (classId: string) => void;
  assignClassAdmin: (userId: string, classId: string) => void;
  removeClassAdmin: (userId: string, classId: string) => void;
  moveStudentToClass: (userId: string, targetClassId: string) => void;
  updateSchoolSettings: (patch: { school_name?: string; accent_color?: string }) => void;

  // Phase 2 Actions
  sendReminder: (studentId: string, message: string) => void;
  adjustStudentXp: (studentId: string, delta: number) => void;

  // Phase 3 Actions: Submissions, Badges, Notifications, Announcements, Offline
  isOnline: boolean;
  offlineFileIds: string[];
  toggleOfflineFile: (fileId: string) => void;
  submitAssignment: (fileId: string, fileName: string, uploadUrl: string) => void;
  gradeSubmission: (submissionId: string, marks: number, feedback: string) => void;
  markAnnouncementRead: (announcementId: string) => void;
  toggleAnnouncementReaction: (announcementId: string, reaction: string) => void;
  markNotificationRead: (notificationId: string) => void;
  requestPushPermission: () => Promise<NotificationPermission | "unsupported">;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

export function SchoolProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DemoDatabase>(INITIAL_DEMO_DB);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [activeScreen, setActiveScreen] = useState<AppScreen>("home");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [viewAsAdminClassId, setViewAsAdminClassId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineFileIds, setOfflineFileIds] = useState<string[]>([]);

  // Hydrate from localStorage + register PWA service worker
  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    try {
      const savedDb = localStorage.getItem(STORAGE_KEY);
      if (savedDb) {
        const parsed = JSON.parse(savedDb);
        setDb({
          ...INITIAL_DEMO_DB,
          ...parsed,
          badges: parsed.badges ?? INITIAL_DEMO_DB.badges,
          user_badges: parsed.user_badges ?? INITIAL_DEMO_DB.user_badges,
          notifications: parsed.notifications ?? INITIAL_DEMO_DB.notifications,
          submissions: parsed.submissions ?? INITIAL_DEMO_DB.submissions,
          announcement_reactions:
            parsed.announcement_reactions ?? INITIAL_DEMO_DB.announcement_reactions,
        });
      }
      const savedUser = localStorage.getItem(AUTH_USER_KEY);
      if (savedUser) {
        setCurrentUserId(savedUser);
      }
      const savedDark = localStorage.getItem(DARK_MODE_KEY);
      if (savedDark === "true") {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
      const savedOffline = localStorage.getItem(OFFLINE_FILES_KEY);
      if (savedOffline) {
        setOfflineFileIds(JSON.parse(savedOffline));
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore
    }
  }, [db, hydrated]);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === currentUserId) ?? null,
    [db.users, currentUserId]
  );

  const effectiveAdminClassId = useMemo(() => {
    if (!currentUser) return null;
    if (currentUser.role === "owner") {
      return viewAsAdminClassId ?? currentUser.class_id;
    }
    if (currentUser.role === "class_admin") {
      return currentUser.class_id;
    }
    return null;
  }, [currentUser, viewAsAdminClassId]);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem(DARK_MODE_KEY, String(next));
      return next;
    });
  };

  const appendAudit = (
    draft: DemoDatabase,
    actor: User | null,
    action: string,
    target: string
  ): DemoDatabase => {
    if (!actor) return draft;
    return {
      ...draft,
      audit_log: [
        {
          id: `aud-${Date.now()}`,
          user_id: actor.id,
          user_name: actor.name,
          action,
          target,
          time: new Date().toISOString(),
        },
        ...draft.audit_log,
      ].slice(0, 100),
    };
  };

  const loginAsDemoUser = (userId: string) => {
    setCurrentUserId(userId);
    localStorage.setItem(AUTH_USER_KEY, userId);
    setViewAsAdminClassId(null);
    const user = db.users.find((u) => u.id === userId);
    if (user?.role === "owner") {
      setActiveScreen("owner_control");
    } else if (user?.role === "class_admin") {
      setActiveScreen("admin_dashboard");
    } else {
      setActiveScreen("home");
    }
  };

  const loginWithCredentials = (email: string) => {
    const found = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!found) {
      return { ok: false, error: "No account found with that email. Use a demo account or sign up with a class code." };
    }
    if (found.status === "banned") {
      return { ok: false, error: "This account has been suspended by the school owner." };
    }
    loginAsDemoUser(found.id);
    return { ok: true };
  };

  const signupWithClassCode = (input: {
    name: string;
    email: string;
    studentId?: string;
    classCode: string;
  }) => {
    const cls = db.classes.find(
      (c) => c.code.toUpperCase() === input.classCode.trim().toUpperCase()
    );
    if (!cls) {
      return { ok: false, error: "Invalid class code. Ask your Class Admin or Owner for the code." };
    }
    if (db.users.some((u) => u.email.toLowerCase() === input.email.trim().toLowerCase())) {
      return { ok: false, error: "An account with this email already exists." };
    }
    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      student_id: input.studentId?.trim() || undefined,
      role: "student",
      class_id: cls.id,
      xp: 0,
      level: "Cadet",
      streak: 0,
      status: "pending",
      last_active_at: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    setCurrentUserId(newUser.id);
    localStorage.setItem(AUTH_USER_KEY, newUser.id);
    setActiveScreen("home");
    return { ok: true };
  };

  const logout = () => {
    setCurrentUserId(null);
    setViewAsAdminClassId(null);
    localStorage.removeItem(AUTH_USER_KEY);
  };

  const resetDemoData = () => {
    setDb(INITIAL_DEMO_DB);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEMO_DB));
  };

  const openSubject = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedCategoryId(null);
    setActiveScreen("subject");
  };

  const openCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setActiveScreen("category");
  };

  const openFileViewer = (fileId: string) => {
    setActiveFileId(fileId);
    if (currentUser) {
      const existing = db.progress.find(
        (p) => p.file_id === fileId && p.user_id === currentUser.id
      );
      if (!existing || existing.status === "not_started") {
        updateFileProgress(fileId, { status: "opened" });
      }
    }
  };

  const closeFileViewer = () => setActiveFileId(null);

  const enterViewAsAdmin = (classId: string) => {
    if (currentUser?.role !== "owner") return;
    setViewAsAdminClassId(classId);
    setActiveScreen("admin_dashboard");
  };

  const exitViewAsAdmin = () => {
    setViewAsAdminClassId(null);
    setActiveScreen("owner_control");
  };

  const getFileProgress = (fileId: string, userId?: string) => {
    const uid = userId ?? currentUser?.id;
    if (!uid) return undefined;
    return db.progress.find((p) => p.file_id === fileId && p.user_id === uid);
  };

  const updateFileProgress = (
    fileId: string,
    patch: Partial<Pick<FileProgress, "status" | "last_page" | "time_spent" | "bookmarked">>
  ) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    setDb((prev) => {
      const idx = prev.progress.findIndex(
        (p) => p.file_id === fileId && p.user_id === currentUser.id
      );
      if (idx === -1) {
        const created: FileProgress = {
          user_id: currentUser.id,
          file_id: fileId,
          status: patch.status ?? "opened",
          last_page: patch.last_page ?? 1,
          time_spent: patch.time_spent ?? 0,
          xp_awarded: 0,
          bookmarked: patch.bookmarked ?? false,
          updated_at: now,
        };
        return { ...prev, progress: [...prev.progress, created] };
      }
      const next = [...prev.progress];
      next[idx] = { ...next[idx], ...patch, updated_at: now };
      return { ...prev, progress: next };
    });
  };

  const markFileCompleted = (fileId: string): number => {
    if (!currentUser) return 0;
    const file = db.files.find((f) => f.id === fileId);
    if (!file) return 0;
    const existing = db.progress.find(
      (p) => p.file_id === fileId && p.user_id === currentUser.id
    );
    // Anti-cheat: XP awarded only once per file
    const alreadyAwarded = existing && existing.xp_awarded > 0;
    let xpToAward = alreadyAwarded ? 0 : file.points;
    if (!alreadyAwarded) {
      if (file.deadline) {
        const onTime = Date.now() <= new Date(file.deadline).getTime();
        xpToAward = onTime ? xpToAward + 5 : Math.max(5, Math.floor(xpToAward * 0.5));
      }
      if (currentUser.streak >= 3) {
        xpToAward += Math.min(15, currentUser.streak);
      }
    }

    // In real Supabase mode, award XP strictly via SECURITY DEFINER RPC (never trust client XP)
    const supabase = getSupabaseClient();
    if (supabase) {
      void supabase.rpc("complete_file", { target_file_id: fileId });
    }

    const now = new Date().toISOString();

    setDb((prev) => {
      const idx = prev.progress.findIndex(
        (p) => p.file_id === fileId && p.user_id === currentUser.id
      );
      const updatedProgress = [...prev.progress];
      if (idx === -1) {
        updatedProgress.push({
          user_id: currentUser.id,
          file_id: fileId,
          status: "completed",
          last_page: 1,
          time_spent: 60,
          completed_at: now,
          xp_awarded: xpToAward,
          bookmarked: false,
          updated_at: now,
        });
      } else {
        updatedProgress[idx] = {
          ...updatedProgress[idx],
          status: "completed",
          completed_at: updatedProgress[idx].completed_at ?? now,
          xp_awarded:
            existing && existing.xp_awarded > 0 ? existing.xp_awarded : xpToAward,
          updated_at: now,
        };
      }

      const updatedUsers = prev.users.map((u) => {
        if (u.id !== currentUser.id || xpToAward === 0) return u;
        const newXp = u.xp + xpToAward;
        return { ...u, xp: newXp, level: getLevelForXp(newXp), last_active_at: now };
      });

      // Automatic Badge Awarding (Phase 3)
      const existingBadges = new Set(
        (prev.user_badges ?? [])
          .filter((ub) => ub.user_id === currentUser.id)
          .map((ub) => ub.badge_id)
      );
      const newBadges = [...(prev.user_badges ?? [])];
      const awardBadge = (badgeId: string) => {
        if (!existingBadges.has(badgeId)) {
          existingBadges.add(badgeId);
          newBadges.push({ user_id: currentUser.id, badge_id: badgeId, awarded_at: now });
        }
      };

      awardBadge("bdg-first");
      if (currentUser.streak >= 7) awardBadge("bdg-streak7");
      if (file.deadline && Date.now() <= new Date(file.deadline).getTime()) {
        awardBadge("bdg-early");
      }
      const cat = prev.categories.find((c) => c.id === file.category_id);
      const parentCat = cat?.parent_id
        ? prev.categories.find((c) => c.id === cat.parent_id)
        : null;
      if (
        cat?.name.toLowerCase().includes("past") ||
        parentCat?.name.toLowerCase().includes("past")
      ) {
        awardBadge("bdg-past");
      }
      const classRank = updatedUsers
        .filter((u) => u.class_id === currentUser.class_id && u.status === "active")
        .sort((a, b) => b.xp - a.xp)
        .findIndex((u) => u.id === currentUser.id);
      if (classRank >= 0 && classRank < 3) {
        awardBadge("bdg-top3");
      }

      return {
        ...prev,
        progress: updatedProgress,
        users: updatedUsers,
        user_badges: newBadges,
      };
    });

    return xpToAward;
  };

  const toggleBookmark = (fileId: string) => {
    const existing = getFileProgress(fileId);
    updateFileProgress(fileId, { bookmarked: !existing?.bookmarked });
  };

  const approveStudent = (userId: string) => {
    setDb((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      const next: DemoDatabase = {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, status: "active" } : u
        ),
      };
      return appendAudit(next, currentUser, "Approved student", targetUser?.name ?? userId);
    });
  };

  const rejectOrBanStudent = (userId: string) => {
    setDb((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      const next: DemoDatabase = {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, status: "banned" } : u
        ),
      };
      return appendAudit(next, currentUser, "Banned/Rejected user", targetUser?.name ?? userId);
    });
  };

  const createSubject = (classId: string, name: string, color: SubjectColorKey) => {
    const subjectId = `sub-${Date.now()}`;
    setDb((prev) => {
      const classSubjects = prev.subjects.filter((s) => s.class_id === classId);
      const newSubject: Subject = {
        id: subjectId,
        class_id: classId,
        name: name.trim(),
        color,
        order: classSubjects.length + 1,
        hidden: false,
      };
      const defaultCats: Category[] = DEFAULT_CATEGORY_NAMES.map((catName, index) => ({
        id: `cat-${subjectId}-${index}`,
        subject_id: subjectId,
        name: catName,
        parent_id: null,
        order: index + 1,
      }));
      const next: DemoDatabase = {
        ...prev,
        subjects: [...prev.subjects, newSubject],
        categories: [...prev.categories, ...defaultCats],
      };
      return appendAudit(next, currentUser, "Created subject", name.trim());
    });
  };

  const updateSubject = (
    subjectId: string,
    patch: Partial<Pick<Subject, "name" | "color" | "hidden" | "order">>
  ) => {
    setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subjectId ? { ...s, ...patch } : s)),
    }));
  };

  const reorderSubjects = (classId: string, orderedIds: string[]) => {
    setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => {
        if (s.class_id !== classId) return s;
        const idx = orderedIds.indexOf(s.id);
        return idx === -1 ? s : { ...s, order: idx + 1 };
      }),
    }));
  };

  const createCategory = (subjectId: string, name: string, parentId: string | null = null) => {
    setDb((prev) => {
      const siblings = prev.categories.filter(
        (c) => c.subject_id === subjectId && c.parent_id === parentId
      );
      const newCat: Category = {
        id: `cat-${Date.now()}`,
        subject_id: subjectId,
        name: name.trim(),
        parent_id: parentId,
        order: siblings.length + 1,
      };
      const next: DemoDatabase = { ...prev, categories: [...prev.categories, newCat] };
      return appendAudit(next, currentUser, "Added category", name.trim());
    });
  };

  const uploadFile = (input: {
    category_id: string;
    title: string;
    description?: string;
    type: FileType;
    url: string;
    tags: string[];
    chapter?: string;
    year?: number;
    difficulty?: FileDifficulty;
    deadline?: string;
    points: number;
    visibility: FileVisibility;
    disable_download?: boolean;
  }) => {
    setDb((prev) => {
      const catFiles = prev.files.filter((f) => f.category_id === input.category_id);
      const newFile: StudyFile = {
        id: `file-${Date.now()}`,
        ...input,
        order: catFiles.length + 1,
        uploaded_by: currentUser?.id ?? "usr-admin-10a",
        created_at: new Date().toISOString(),
        demo_pages:
          input.type === "pdf"
            ? [
                `${input.title}\n\n${input.description || "Uploaded study material."}\n\nChapter: ${input.chapter || "General"} | Points: ${input.points} XP`,
              ]
            : undefined,
      };
      const next: DemoDatabase = { ...prev, files: [newFile, ...prev.files] };
      return appendAudit(next, currentUser, "Uploaded file", input.title);
    });
  };

  const bulkUploadFiles = (
    categoryId: string,
    items: Array<{ title: string; url: string; type: FileType; points?: number }>
  ) => {
    setDb((prev) => {
      const now = Date.now();
      const created: StudyFile[] = items.map((item, idx) => ({
        id: `file-${now}-${idx}`,
        category_id: categoryId,
        title: item.title,
        type: item.type,
        url: item.url,
        tags: ["bulk-upload"],
        points: item.points ?? 20,
        visibility: "visible",
        order: idx + 1,
        uploaded_by: currentUser?.id ?? "usr-admin-10a",
        created_at: new Date().toISOString(),
        demo_pages: [`${item.title}\n\nUploaded via bulk upload.`],
      }));
      const next: DemoDatabase = { ...prev, files: [...created, ...prev.files] };
      return appendAudit(next, currentUser, "Bulk uploaded files", `${items.length} files`);
    });
  };

  const updateFile = (fileId: string, patch: Partial<StudyFile>) => {
    setDb((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === fileId ? { ...f, ...patch } : f)),
    }));
  };

  const duplicateFileToClass = (fileId: string, targetClassId: string) => {
    const file = db.files.find((f) => f.id === fileId);
    if (!file) return;
    const targetSubject = db.subjects.find((s) => s.class_id === targetClassId);
    if (!targetSubject) return;
    const targetCategory = db.categories.find((c) => c.subject_id === targetSubject.id);
    if (!targetCategory) return;

    uploadFile({
      category_id: targetCategory.id,
      title: `${file.title} (Copy)`,
      description: file.description,
      type: file.type,
      url: file.url,
      tags: file.tags,
      chapter: file.chapter,
      year: file.year,
      difficulty: file.difficulty,
      deadline: file.deadline,
      points: file.points,
      visibility: "visible",
      disable_download: file.disable_download,
    });
  };

  const postAnnouncement = (input: {
    scope: "school" | "class";
    class_id: string | null;
    title: string;
    body: string;
    priority: AnnouncementPriority;
    pinned: boolean;
    expires_at?: string;
  }) => {
    const newAnn: Announcement = {
      id: `ann-${Date.now()}`,
      ...input,
      created_by: currentUser?.id ?? "usr-owner",
      created_at: new Date().toISOString(),
      read_by: currentUser ? [currentUser.id] : [],
    };
    setDb((prev) => {
      const next = { ...prev, announcements: [newAnn, ...prev.announcements] };
      return appendAudit(next, currentUser, "Posted announcement", input.title);
    });
  };

  const setDailyGoal = (classId: string | null, target: number) => {
    const today = new Date().toISOString().slice(0, 10);
    setDb((prev) => {
      const existingIdx = prev.daily_goals.findIndex(
        (g) => g.class_id === classId && g.date === today
      );
      const goals = [...prev.daily_goals];
      if (existingIdx >= 0) {
        goals[existingIdx] = { ...goals[existingIdx], target };
      } else {
        goals.push({
          id: `goal-${Date.now()}`,
          class_id: classId,
          type: "complete_files",
          target,
          date: today,
        });
      }
      return { ...prev, daily_goals: goals };
    });
  };

  const createClass = (name: string, code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!name.trim() || !cleanCode) {
      return { ok: false, error: "Class name and invite code are required." };
    }
    if (db.classes.some((c) => c.code.toUpperCase() === cleanCode)) {
      return { ok: false, error: "That class code is already in use." };
    }
    const newCls: SchoolClass = {
      id: `cls-${Date.now()}`,
      name: name.trim(),
      code: cleanCode,
      created_at: new Date().toISOString(),
    };
    setDb((prev) => {
      const next = { ...prev, classes: [...prev.classes, newCls] };
      return appendAudit(next, currentUser, "Created class", newCls.name);
    });
    return { ok: true };
  };

  const deleteClass = (classId: string) => {
    setDb((prev) => {
      const target = prev.classes.find((c) => c.id === classId);
      const next: DemoDatabase = {
        ...prev,
        classes: prev.classes.filter((c) => c.id !== classId),
        class_admins: prev.class_admins.filter((ca) => ca.class_id !== classId),
      };
      return appendAudit(next, currentUser, "Deleted class", target?.name ?? classId);
    });
  };

  const assignClassAdmin = (userId: string, classId: string) => {
    setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const cls = prev.classes.find((c) => c.id === classId);
      const already = prev.class_admins.some(
        (ca) => ca.user_id === userId && ca.class_id === classId
      );
      const next: DemoDatabase = {
        ...prev,
        class_admins: already
          ? prev.class_admins
          : [...prev.class_admins, { user_id: userId, class_id: classId }],
        users: prev.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                role: u.role === "owner" ? "owner" : ("class_admin" as UserRole),
                class_id: classId,
                status: "active",
              }
            : u
        ),
      };
      return appendAudit(
        next,
        currentUser,
        "Assigned Class Admin",
        `${user?.name ?? userId} -> ${cls?.name ?? classId}`
      );
    });
  };

  const removeClassAdmin = (userId: string, classId: string) => {
    setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const remaining = prev.class_admins.filter(
        (ca) => !(ca.user_id === userId && ca.class_id === classId)
      );
      const stillAdminAnywhere = remaining.some((ca) => ca.user_id === userId);
      const next: DemoDatabase = {
        ...prev,
        class_admins: remaining,
        users: prev.users.map((u) =>
          u.id === userId && u.role !== "owner" && !stillAdminAnywhere
            ? { ...u, role: "student" }
            : u
        ),
      };
      return appendAudit(next, currentUser, "Removed Class Admin", user?.name ?? userId);
    });
  };

  const moveStudentToClass = (userId: string, targetClassId: string) => {
    setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const cls = prev.classes.find((c) => c.id === targetClassId);
      const next: DemoDatabase = {
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, class_id: targetClassId } : u
        ),
      };
      return appendAudit(
        next,
        currentUser,
        "Moved student",
        `${user?.name ?? userId} -> ${cls?.name ?? targetClassId}`
      );
    });
  };

  const updateSchoolSettings = (patch: { school_name?: string; accent_color?: string }) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const sendReminder = (studentId: string, message: string) => {
    setDb((prev) => {
      const target = prev.users.find((u) => u.id === studentId);
      const next: DemoDatabase = {
        ...prev,
        notifications: [
          {
            id: `not-${Date.now()}`,
            user_id: studentId,
            text: message,
            read: false,
            created_at: new Date().toISOString(),
          },
          ...(prev.notifications ?? []),
        ],
      };
      return appendAudit(next, currentUser, "Sent reminder", target?.name ?? studentId);
    });
  };

  const adjustStudentXp = (studentId: string, delta: number) => {
    if (currentUser?.role !== "owner") return;
    setDb((prev) => {
      const target = prev.users.find((u) => u.id === studentId);
      const next: DemoDatabase = {
        ...prev,
        users: prev.users.map((u) => {
          if (u.id !== studentId) return u;
          const nextXp = Math.max(0, u.xp + delta);
          return { ...u, xp: nextXp, level: getLevelForXp(nextXp) };
        }),
      };
      return appendAudit(
        next,
        currentUser,
        `Adjusted XP (${delta >= 0 ? `+${delta}` : delta})`,
        target?.name ?? studentId
      );
    });
  };

  const toggleOfflineFile = (fileId: string) => {
    setOfflineFileIds((prev) => {
      const next = prev.includes(fileId)
        ? prev.filter((id) => id !== fileId)
        : [...prev, fileId];
      localStorage.setItem(OFFLINE_FILES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const submitAssignment = (fileId: string, fileName: string, uploadUrl: string) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      submissions: [
        {
          id: `subm-${Date.now()}`,
          user_id: currentUser.id,
          file_id: fileId,
          file_name: fileName,
          upload_url: uploadUrl,
          max_marks: 100,
          status: "submitted",
          created_at: now,
        },
        ...(prev.submissions ?? []),
      ],
    }));
  };

  const gradeSubmission = (submissionId: string, marks: number, feedback: string) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const subm = (prev.submissions ?? []).find((s) => s.id === submissionId);
      const file = subm ? prev.files.find((f) => f.id === subm.file_id) : null;
      const next: DemoDatabase = {
        ...prev,
        submissions: (prev.submissions ?? []).map((s) =>
          s.id === submissionId
            ? { ...s, marks, feedback, status: "checked", checked_at: now }
            : s
        ),
        notifications: subm
          ? [
              {
                id: `not-${Date.now()}`,
                user_id: subm.user_id,
                text: `Your submission for "${file?.title ?? "Assignment"}" was checked: ${marks}/100.`,
                read: false,
                created_at: now,
              },
              ...(prev.notifications ?? []),
            ]
          : prev.notifications ?? [],
      };
      return appendAudit(
        next,
        currentUser,
        `Checked submission (${marks}/100)`,
        file?.title ?? submissionId
      );
    });
  };

  const markAnnouncementRead = (announcementId: string) => {
    if (!currentUser) return;
    setDb((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === announcementId && !a.read_by.includes(currentUser.id)
          ? { ...a, read_by: [...a.read_by, currentUser.id] }
          : a
      ),
    }));
  };

  const toggleAnnouncementReaction = (announcementId: string, reaction: string) => {
    if (!currentUser) return;
    setDb((prev) => {
      const existing = (prev.announcement_reactions ?? []).some(
        (r) =>
          r.announcement_id === announcementId &&
          r.user_id === currentUser.id &&
          r.reaction === reaction
      );
      return {
        ...prev,
        announcement_reactions: existing
          ? (prev.announcement_reactions ?? []).filter(
              (r) =>
                !(
                  r.announcement_id === announcementId &&
                  r.user_id === currentUser.id &&
                  r.reaction === reaction
                )
            )
          : [
              ...(prev.announcement_reactions ?? []),
              { announcement_id: announcementId, user_id: currentUser.id, reaction },
            ],
      };
    });
  };

  const markNotificationRead = (notificationId: string) => {
    setDb((prev) => ({
      ...prev,
      notifications: (prev.notifications ?? []).map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  const requestPushPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }
    return Notification.requestPermission();
  };

  const value: SchoolContextValue = {
    db,
    currentUser,
    isSupabaseMode: isSupabaseConfigured(),
    darkMode,
    toggleDarkMode,
    activeScreen,
    setActiveScreen,
    selectedSubjectId,
    openSubject,
    selectedCategoryId,
    openCategory,
    activeFileId,
    openFileViewer,
    closeFileViewer,
    viewAsAdminClassId,
    enterViewAsAdmin,
    exitViewAsAdmin,
    effectiveAdminClassId,
    loginAsDemoUser,
    loginWithCredentials,
    signupWithClassCode,
    logout,
    resetDemoData,
    getFileProgress,
    updateFileProgress,
    markFileCompleted,
    toggleBookmark,
    approveStudent,
    rejectOrBanStudent,
    createSubject,
    updateSubject,
    reorderSubjects,
    createCategory,
    uploadFile,
    bulkUploadFiles,
    updateFile,
    duplicateFileToClass,
    postAnnouncement,
    setDailyGoal,
    createClass,
    deleteClass,
    assignClassAdmin,
    removeClassAdmin,
    moveStudentToClass,
    updateSchoolSettings,
    sendReminder,
    adjustStudentXp,
    isOnline,
    offlineFileIds,
    toggleOfflineFile,
    submitAssignment,
    gradeSubmission,
    markAnnouncementRead,
    toggleAnnouncementReaction,
    markNotificationRead,
    requestPushPermission,
  };

  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>;
}

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error("useSchool must be used inside SchoolProvider");
  return ctx;
}
