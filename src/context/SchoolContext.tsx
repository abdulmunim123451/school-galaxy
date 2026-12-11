"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DemoDatabase, INITIAL_DEMO_DB } from "@/data/seed";
import {
  Announcement,
  AnnouncementPriority,
  AppScreen,
  Category,
  FileDifficulty,
  FileProgress,
  FileType,
  FileVisibility,
  LeaderboardEntry,
  SchoolClass,
  StudyFile,
  Subject,
  SubjectColorKey,
  User,
  UserRole,
} from "@/types/school";
import {
  getSupabaseClient,
  isDemoModeAllowed,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  OfflineMeta,
  cacheFileOffline,
  listOfflineMeta,
  removeOfflineFile,
} from "@/lib/offlineCache";
import { ActionResult, createAuthActions } from "@/hooks/useAuthActions";
import { createProgressActions } from "@/hooks/useProgressActions";
import { createAdminActions } from "@/hooks/useAdminActions";
import { createOwnerActions } from "@/hooks/useOwnerActions";

export type { ActionResult };

const STORAGE_KEY = "school_galaxy_demo_db_v1";
const AUTH_USER_KEY = "school_galaxy_current_user_id_v1";

interface SchoolContextValue {
  db: DemoDatabase;
  leaderboard: LeaderboardEntry[];
  currentUser: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  isSupabaseMode: boolean;
  demoModeAllowed: boolean;
  refreshData: () => Promise<void>;

  activeScreen: AppScreen;
  setActiveScreen: (screen: AppScreen) => void;
  selectedSubjectId: string | null;
  openSubject: (subjectId: string) => void;
  selectedCategoryId: string | null;
  openCategory: (categoryId: string) => void;
  activeFileId: string | null;
  openFileViewer: (fileId: string) => void;
  closeFileViewer: () => void;

  viewAsAdminClassId: string | null;
  enterViewAsAdmin: (classId: string) => void;
  exitViewAsAdmin: () => void;
  effectiveAdminClassId: string | null;

  loginAsDemoUser: (userId: string) => void;
  loginWithCredentials: (email: string, password: string) => Promise<ActionResult>;
  signupWithClassCode: (input: {
    name: string;
    email: string;
    password: string;
    studentId?: string;
    classCode: string;
  }) => Promise<ActionResult>;
  sendPasswordReset: (email: string) => Promise<ActionResult>;
  logout: () => Promise<void>;
  resetDemoData: () => void;

  getFileProgress: (fileId: string, userId?: string) => FileProgress | undefined;
  updateFileProgress: (
    fileId: string,
    patch: Partial<Pick<FileProgress, "status" | "last_page" | "time_spent" | "bookmarked">>
  ) => Promise<void>;
  markFileCompleted: (fileId: string) => Promise<{ xpAwarded: number; error?: string }>;
  toggleBookmark: (fileId: string) => Promise<void>;
  getSignedFileUrl: (rawUrl: string) => Promise<string | null>;

  approveStudent: (userId: string) => Promise<ActionResult>;
  rejectOrBanStudent: (userId: string) => Promise<ActionResult>;
  createSubject: (classId: string, name: string, color: SubjectColorKey) => Promise<ActionResult>;
  updateSubject: (
    subjectId: string,
    patch: Partial<Pick<Subject, "name" | "color" | "hidden" | "order">>
  ) => Promise<ActionResult>;
  reorderSubjects: (classId: string, orderedIds: string[]) => Promise<ActionResult>;
  createCategory: (
    subjectId: string,
    name: string,
    parentId?: string | null
  ) => Promise<ActionResult>;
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
    localFile?: File;
    subjectId?: string;
    classId?: string;
  }) => Promise<ActionResult>;
  bulkUploadFiles: (
    categoryId: string,
    items: Array<{ title: string; url: string; type: FileType; points?: number; localFile?: File }>,
    subjectId?: string,
    classId?: string
  ) => Promise<ActionResult>;
  updateFile: (fileId: string, patch: Partial<StudyFile>) => Promise<ActionResult>;
  duplicateFileToClass: (fileId: string, targetClassId: string) => Promise<ActionResult>;
  postAnnouncement: (input: {
    scope: "school" | "class";
    class_id: string | null;
    title: string;
    body: string;
    priority: AnnouncementPriority;
    pinned: boolean;
    expires_at?: string;
  }) => Promise<ActionResult>;
  setDailyGoal: (classId: string | null, target: number) => Promise<ActionResult>;

  createClass: (name: string, code: string) => Promise<ActionResult>;
  deleteClass: (classId: string) => Promise<ActionResult>;
  rotateClassCode: (classId: string, newCode?: string, active?: boolean) => Promise<ActionResult>;
  assignClassAdmin: (userId: string, classId: string) => Promise<ActionResult>;
  removeClassAdmin: (userId: string, classId: string) => Promise<ActionResult>;
  moveStudentToClass: (userId: string, targetClassId: string) => Promise<ActionResult>;
  updateSchoolSettings: (patch: {
    school_name?: string;
    accent_color?: string;
    logo_url?: string;
  }) => Promise<ActionResult>;

  sendReminder: (studentId: string, message: string) => Promise<ActionResult>;
  adjustStudentXp: (studentId: string, delta: number) => Promise<ActionResult>;
  isOnline: boolean;
  offlineMeta: OfflineMeta[];
  offlineFileIds: string[];
  saveFileForOffline: (file: StudyFile) => Promise<ActionResult>;
  removeFileFromOffline: (fileId: string) => Promise<void>;
  toggleOfflineFile: (fileId: string) => Promise<void>;
  submitAssignment: (
    fileId: string,
    fileName: string,
    uploadUrl: string,
    localFile?: File
  ) => Promise<ActionResult>;
  gradeSubmission: (
    submissionId: string,
    marks: number,
    feedback: string
  ) => Promise<ActionResult>;
  markAnnouncementRead: (announcementId: string) => Promise<void>;
  toggleAnnouncementReaction: (announcementId: string, reaction: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  requestPushPermission: () => Promise<NotificationPermission | "unsupported">;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

const EMPTY_DB: DemoDatabase = {
  settings: { school_name: "School Galaxy", accent_color: "#3451F5" },
  classes: [],
  users: [],
  class_admins: [],
  subjects: [],
  categories: [],
  files: [],
  progress: [],
  submissions: [],
  announcements: [],
  announcement_reactions: [],
  daily_goals: [],
  badges: [],
  user_badges: [],
  notifications: [],
  audit_log: [],
};

export function SchoolProvider({ children }: { children: React.ReactNode }) {
  const supabaseMode = isSupabaseConfigured();
  const demoAllowed = isDemoModeAllowed();

  const [db, setDb] = useState<DemoDatabase>(() => {
    if (supabaseMode) return EMPTY_DB;
    if (typeof window !== "undefined") {
      try {
        const savedDb = localStorage.getItem(STORAGE_KEY);
        if (savedDb) {
          const parsed = JSON.parse(savedDb);
          return {
            ...INITIAL_DEMO_DB,
            ...parsed,
            badges: parsed.badges ?? INITIAL_DEMO_DB.badges,
            user_badges: parsed.user_badges ?? INITIAL_DEMO_DB.user_badges,
            notifications: parsed.notifications ?? INITIAL_DEMO_DB.notifications,
            submissions: parsed.submissions ?? INITIAL_DEMO_DB.submissions,
            announcement_reactions:
              parsed.announcement_reactions ?? INITIAL_DEMO_DB.announcement_reactions,
          };
        }
      } catch {
        // ignore
      }
    }
    return INITIAL_DEMO_DB;
  });

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    if (supabaseMode || typeof window === "undefined") return null;
    return localStorage.getItem(AUTH_USER_KEY);
  });
  const [authLoading, setAuthLoading] = useState<boolean>(supabaseMode);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeScreen, setActiveScreen] = useState<AppScreen>("home");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [viewAsAdminClassId, setViewAsAdminClassId] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [offlineMeta, setOfflineMeta] = useState<OfflineMeta[]>([]);

  const loadSupabaseData = useCallback(async (uid: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [
        settingsRes,
        classesRes,
        usersRes,
        adminsRes,
        subjectsRes,
        categoriesRes,
        filesRes,
        progressRes,
        submissionsRes,
        announcementsRes,
        readsRes,
        reactionsRes,
        goalsRes,
        badgesRes,
        userBadgesRes,
        notificationsRes,
        auditRes,
        leaderboardRes,
      ] = await Promise.all([
        supabase.from("school_settings").select("*").limit(1).maybeSingle(),
        supabase.from("classes").select("*").order("created_at", { ascending: true }),
        supabase.from("users").select("*").order("name", { ascending: true }),
        supabase.from("class_admins").select("*"),
        supabase.from("subjects").select("*").order("order", { ascending: true }),
        supabase.from("categories").select("*").order("order", { ascending: true }),
        supabase.from("files").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
        supabase.from("progress").select("*"),
        supabase.from("submissions").select("*").order("created_at", { ascending: false }),
        supabase.from("announcements").select("*").order("created_at", { ascending: false }),
        supabase.from("announcement_reads").select("*"),
        supabase.from("announcement_reactions").select("*"),
        supabase.from("daily_goals").select("*"),
        supabase.from("badges").select("*"),
        supabase.from("user_badges").select("*"),
        supabase.from("notifications").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
        supabase.from("audit_log").select("*, users(name)").order("time", { ascending: false }).limit(100),
        supabase.rpc("get_leaderboard", { scope_filter: "school", timeframe_filter: "all_time" }),
      ]);

      const readsByAnn = new Map<string, string[]>();
      (readsRes.data ?? []).forEach((r: { announcement_id: string; user_id: string }) => {
        const arr = readsByAnn.get(r.announcement_id) ?? [];
        arr.push(r.user_id);
        readsByAnn.set(r.announcement_id, arr);
      });

      const mappedUsers: User[] = (usersRes.data ?? []).map((u: Record<string, unknown>) => ({
        id: String(u.id),
        name: String(u.name ?? "User"),
        email: String(u.email ?? ""),
        student_id: u.student_id ? String(u.student_id) : undefined,
        role: (u.role as UserRole) ?? "student",
        class_id: u.class_id ? String(u.class_id) : null,
        avatar: u.avatar ? String(u.avatar) : undefined,
        xp: Number(u.xp ?? 0),
        level: (u.level as User["level"]) ?? "Cadet",
        streak: Number(u.streak ?? 0),
        status: (u.status as User["status"]) ?? "pending",
        last_active_at: String(u.last_active_at ?? u.created_at ?? new Date().toISOString()),
      }));

      const mappedAnnouncements: Announcement[] = (announcementsRes.data ?? []).map(
        (a: Record<string, unknown>) => ({
          id: String(a.id),
          scope: (a.scope as "school" | "class") ?? "school",
          class_id: a.class_id ? String(a.class_id) : null,
          title: String(a.title ?? ""),
          body: String(a.body ?? ""),
          priority: (a.priority as AnnouncementPriority) ?? "normal",
          pinned: Boolean(a.pinned),
          expires_at: a.expires_at ? String(a.expires_at) : undefined,
          created_by: String(a.created_by ?? ""),
          created_at: String(a.created_at ?? new Date().toISOString()),
          read_by: readsByAnn.get(String(a.id)) ?? [],
        })
      );

      const mappedAudit = (auditRes.data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        user_id: String(row.user_id ?? ""),
        user_name:
          row.users && typeof row.users === "object" && "name" in row.users
            ? String((row.users as { name: string }).name)
            : "Admin",
        action: String(row.action ?? ""),
        target: String(row.target ?? ""),
        time: String(row.time ?? new Date().toISOString()),
      }));

      setDb({
        settings: settingsRes.data
          ? {
              school_name: settingsRes.data.school_name ?? "School Galaxy",
              logo_url: settingsRes.data.logo_url ?? undefined,
              accent_color: settingsRes.data.accent_color ?? "#3451F5",
            }
          : { school_name: "School Galaxy", accent_color: "#3451F5" },
        classes: (classesRes.data ?? []) as SchoolClass[],
        users: mappedUsers,
        class_admins: (adminsRes.data ?? []) as DemoDatabase["class_admins"],
        subjects: (subjectsRes.data ?? []) as Subject[],
        categories: (categoriesRes.data ?? []) as Category[],
        files: (filesRes.data ?? []) as StudyFile[],
        progress: (progressRes.data ?? []) as FileProgress[],
        submissions: (submissionsRes.data ?? []).map((s: Record<string, unknown>) => ({
          id: String(s.id),
          user_id: String(s.user_id),
          file_id: String(s.file_id),
          file_name: String(s.file_name ?? "Submission"),
          upload_url: String(s.upload_url),
          marks: s.marks != null ? Number(s.marks) : undefined,
          max_marks: Number(s.max_marks ?? 100),
          feedback: s.feedback ? String(s.feedback) : undefined,
          status: (s.status as "submitted" | "checked") ?? "submitted",
          created_at: String(s.created_at ?? new Date().toISOString()),
          checked_at: s.checked_at ? String(s.checked_at) : undefined,
        })),
        announcements: mappedAnnouncements,
        announcement_reactions: (reactionsRes.data ?? []) as DemoDatabase["announcement_reactions"],
        daily_goals: (goalsRes.data ?? []) as DemoDatabase["daily_goals"],
        badges: (badgesRes.data ?? []) as DemoDatabase["badges"],
        user_badges: (userBadgesRes.data ?? []) as DemoDatabase["user_badges"],
        notifications: (notificationsRes.data ?? []) as DemoDatabase["notifications"],
        audit_log: mappedAudit,
      });

      if (!leaderboardRes.error && Array.isArray(leaderboardRes.data)) {
        setLeaderboard(leaderboardRes.data as LeaderboardEntry[]);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to load school data.");
    } finally {
      setDataLoading(false);
    }
  }, [setDataLoading, setDataError, setDb, setLeaderboard]);

  const refreshData = useCallback(async () => {
    if (supabaseMode && currentUserId) {
      await loadSupabaseData(currentUserId);
    }
  }, [supabaseMode, currentUserId, loadSupabaseData]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        const uid = data.user?.id ?? null;
        setCurrentUserId(uid);
        if (uid) {
          setOfflineMeta(listOfflineMeta(uid));
          void loadSupabaseData(uid);
        }
        setAuthLoading(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const uid = session?.user?.id ?? null;
        setCurrentUserId(uid);
        if (uid) {
          setOfflineMeta(listOfflineMeta(uid));
          void loadSupabaseData(uid);
        } else {
          setViewAsAdminClassId(null);
        }
      });

      return () => {
        subscription.unsubscribe();
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
      };
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [loadSupabaseData]);

  useEffect(() => {
    if (supabaseMode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore
    }
  }, [db, supabaseMode]);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === currentUserId) ?? null,
    [db.users, currentUserId]
  );

  const effectiveAdminClassId = useMemo(() => {
    if (!currentUser) return null;
    if (currentUser.role === "owner") {
      return viewAsAdminClassId ?? currentUser.class_id ?? db.classes[0]?.id ?? null;
    }
    if (currentUser.role === "class_admin") {
      return currentUser.class_id;
    }
    return null;
  }, [currentUser, viewAsAdminClassId, db.classes]);

  const authActions = createAuthActions({
    db,
    setDb,
    currentUserId,
    setCurrentUserId,
    loadSupabaseData,
    demoAllowed,
    authUserKey: AUTH_USER_KEY,
  });

  const progressActions = createProgressActions({
    db,
    setDb,
    currentUser,
    loadSupabaseData,
    setDataError,
  });

  const adminActions = createAdminActions({
    db,
    setDb,
    currentUser,
    effectiveAdminClassId,
    loadSupabaseData,
  });

  const ownerActions = createOwnerActions({
    db,
    setDb,
    currentUser,
    loadSupabaseData,
  });

  const loginAsDemoUser = (userId: string) => {
    if (!demoAllowed) return;
    setCurrentUserId(userId);
    localStorage.setItem(AUTH_USER_KEY, userId);
    setViewAsAdminClassId(null);
    const user = db.users.find((u) => u.id === userId);
    if (user?.role === "owner") setActiveScreen("owner_control");
    else if (user?.role === "class_admin") setActiveScreen("admin_dashboard");
    else setActiveScreen("home");
  };

  const resetDemoData = () => {
    if (supabaseMode) return;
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
        void progressActions.updateFileProgress(fileId, { status: "opened" });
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

  const toggleBookmark = async (fileId: string) => {
    const existing = getFileProgress(fileId);
    await progressActions.updateFileProgress(fileId, {
      bookmarked: !existing?.bookmarked,
    });
  };

  const bulkUploadFiles = async (
    categoryId: string,
    items: Array<{ title: string; url: string; type: FileType; points?: number; localFile?: File }>,
    subjectId?: string,
    classId?: string
  ): Promise<ActionResult> => {
    for (const item of items) {
      const res = await adminActions.uploadFile({
        category_id: categoryId,
        title: item.title,
        type: item.type,
        url: item.url,
        tags: ["bulk-upload"],
        points: item.points ?? 20,
        visibility: "visible",
        localFile: item.localFile,
        subjectId,
        classId,
      });
      if (!res.ok) return res;
    }
    return { ok: true };
  };

  const duplicateFileToClass = async (
    fileId: string,
    targetClassId: string
  ): Promise<ActionResult> => {
    const file = db.files.find((f) => f.id === fileId);
    if (!file) return { ok: false, error: "File not found" };
    const targetSubject = db.subjects.find((s) => s.class_id === targetClassId);
    if (!targetSubject) return { ok: false, error: "Target class has no subjects yet." };
    const targetCategory = db.categories.find((c) => c.subject_id === targetSubject.id);
    if (!targetCategory) return { ok: false, error: "Target subject has no categories." };

    return adminActions.uploadFile({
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

  const offlineFileIds = useMemo(() => offlineMeta.map((m) => m.fileId), [offlineMeta]);

  const saveFileForOffline = async (file: StudyFile): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: "Not signed in" };
    if (file.disable_download) {
      return { ok: false, error: "Offline download is disabled for this file." };
    }
    try {
      const resolvedUrl = (await progressActions.getSignedFileUrl(file.url)) ?? file.url;
      await cacheFileOffline(
        currentUser.id,
        file.id,
        file.title,
        resolvedUrl,
        file.demo_pages?.join("\n\n---\n\n") ?? file.description ?? file.title
      );
      setOfflineMeta(listOfflineMeta(currentUser.id));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to save file offline.",
      };
    }
  };

  const removeFileFromOffline = async (fileId: string) => {
    if (!currentUser) return;
    await removeOfflineFile(currentUser.id, fileId);
    setOfflineMeta(listOfflineMeta(currentUser.id));
  };

  const toggleOfflineFile = async (fileId: string) => {
    const file = db.files.find((f) => f.id === fileId);
    if (!file) return;
    if (offlineFileIds.includes(fileId)) await removeFileFromOffline(fileId);
    else await saveFileForOffline(file);
  };

  const markAnnouncementRead = async (announcementId: string) => {
    if (!currentUser) return;
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("announcement_reads")
        .upsert(
          { announcement_id: announcementId, user_id: currentUser.id },
          { onConflict: "announcement_id,user_id" }
        );
    }
    setDb((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === announcementId && !a.read_by.includes(currentUser.id)
          ? { ...a, read_by: [...a.read_by, currentUser.id] }
          : a
      ),
    }));
  };

  const toggleAnnouncementReaction = async (announcementId: string, reaction: string) => {
    if (!currentUser) return;
    const existing = (db.announcement_reactions ?? []).some(
      (r) =>
        r.announcement_id === announcementId &&
        r.user_id === currentUser.id &&
        r.reaction === reaction
    );
    const supabase = getSupabaseClient();
    if (supabase) {
      if (existing) {
        await supabase
          .from("announcement_reactions")
          .delete()
          .eq("announcement_id", announcementId)
          .eq("user_id", currentUser.id)
          .eq("reaction", reaction);
      } else {
        await supabase.from("announcement_reactions").insert({
          announcement_id: announcementId,
          user_id: currentUser.id,
          reaction,
        });
      }
    }
    setDb((prev) => ({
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
    }));
  };

  const markNotificationRead = async (notificationId: string) => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("notifications").update({ read: true }).eq("id", notificationId);
    }
    setDb((prev) => ({
      ...prev,
      notifications: (prev.notifications ?? []).map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = async () => {
    if (!currentUser) return;
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("notifications").update({ read: true }).eq("user_id", currentUser.id);
    }
    setDb((prev) => ({
      ...prev,
      notifications: (prev.notifications ?? []).map((n) =>
        n.user_id === currentUser.id ? { ...n, read: true } : n
      ),
    }));
  };

  const requestPushPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }
    return Notification.requestPermission();
  };

  return (
    <SchoolContext.Provider
      value={{
        db,
        leaderboard,
        currentUser,
        authLoading,
        dataLoading,
        dataError,
        isSupabaseMode: supabaseMode,
        demoModeAllowed: demoAllowed,
        refreshData,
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
        ...authActions,
        resetDemoData,
        getFileProgress,
        ...progressActions,
        toggleBookmark,
        ...adminActions,
        bulkUploadFiles,
        duplicateFileToClass,
        ...ownerActions,
        isOnline,
        offlineMeta,
        offlineFileIds,
        saveFileForOffline,
        removeFileFromOffline,
        toggleOfflineFile,
        markAnnouncementRead,
        toggleAnnouncementReaction,
        markNotificationRead,
        markAllNotificationsRead,
        requestPushPermission,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
}

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error("useSchool must be used inside SchoolProvider");
  return ctx;
}
