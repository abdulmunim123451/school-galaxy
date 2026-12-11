import { DemoDatabase } from "@/data/seed";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  Announcement,
  AnnouncementPriority,
  Category,
  DEFAULT_CATEGORY_NAMES,
  FileDifficulty,
  FileType,
  FileVisibility,
  StudyFile,
  Subject,
  SubjectColorKey,
  User,
} from "@/types/school";
import { ActionResult } from "./useAuthActions";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function createAdminActions(deps: {
  db: DemoDatabase;
  setDb: React.Dispatch<React.SetStateAction<DemoDatabase>>;
  currentUser: User | null;
  effectiveAdminClassId: string | null;
  loadSupabaseData: (uid: string) => Promise<void>;
}) {
  const appendDemoAudit = (draft: DemoDatabase, action: string, target: string): DemoDatabase => {
    if (!deps.currentUser) return draft;
    return {
      ...draft,
      audit_log: [
        {
          id: `aud-${Date.now()}`,
          user_id: deps.currentUser.id,
          user_name: deps.currentUser.name,
          action,
          target,
          time: new Date().toISOString(),
        },
        ...draft.audit_log,
      ].slice(0, 100),
    };
  };

  const approveStudent = async (userId: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("users")
        .update({ status: "active" })
        .eq("id", userId);
      if (error) return { ok: false, error: error.message };
      await supabase.from("notifications").insert({
        user_id: userId,
        text: "Your School Galaxy account has been approved!",
      });
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Approved student",
        target: userId,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      return appendDemoAudit(
        { ...prev, users: prev.users.map((u) => (u.id === userId ? { ...u, status: "active" } : u)) },
        "Approved student",
        target?.name ?? userId
      );
    });
    return { ok: true };
  };

  const rejectOrBanStudent = async (userId: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("users")
        .update({ status: "banned" })
        .eq("id", userId);
      if (error) return { ok: false, error: error.message };
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Banned/Rejected user",
        target: userId,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const target = prev.users.find((u) => u.id === userId);
      return appendDemoAudit(
        { ...prev, users: prev.users.map((u) => (u.id === userId ? { ...u, status: "banned" } : u)) },
        "Banned/Rejected user",
        target?.name ?? userId
      );
    });
    return { ok: true };
  };

  const createSubject = async (
    classId: string,
    name: string,
    color: SubjectColorKey
  ): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const classSubjects = deps.db.subjects.filter((s) => s.class_id === classId);
      const { data: subRow, error } = await supabase
        .from("subjects")
        .insert({
          class_id: classId,
          name: name.trim(),
          color,
          order: classSubjects.length + 1,
          hidden: false,
        })
        .select()
        .single();
      if (error || !subRow) return { ok: false, error: error?.message ?? "Failed to add subject" };

      await supabase.from("categories").insert(
        DEFAULT_CATEGORY_NAMES.map((catName, idx) => ({
          subject_id: subRow.id,
          name: catName,
          parent_id: null,
          order: idx + 1,
        }))
      );
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Created subject",
        target: name.trim(),
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    const subjectId = `sub-${Date.now()}`;
    deps.setDb((prev) => {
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
      return appendDemoAudit(
        {
          ...prev,
          subjects: [...prev.subjects, newSubject],
          categories: [...prev.categories, ...defaultCats],
        },
        "Created subject",
        name.trim()
      );
    });
    return { ok: true };
  };

  const updateSubject = async (
    subjectId: string,
    patch: Partial<Pick<Subject, "name" | "color" | "hidden" | "order">>
  ): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("subjects").update(patch).eq("id", subjectId);
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subjectId ? { ...s, ...patch } : s)),
    }));
    return { ok: true };
  };

  const reorderSubjects = async (classId: string, orderedIds: string[]): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await Promise.all(
        orderedIds.map((id, idx) =>
          supabase.from("subjects").update({ order: idx + 1 }).eq("id", id)
        )
      );
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => {
        if (s.class_id !== classId) return s;
        const idx = orderedIds.indexOf(s.id);
        return idx === -1 ? s : { ...s, order: idx + 1 };
      }),
    }));
    return { ok: true };
  };

  const createCategory = async (
    subjectId: string,
    name: string,
    parentId: string | null = null
  ): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const siblings = deps.db.categories.filter(
        (c) => c.subject_id === subjectId && c.parent_id === parentId
      );
      const { error } = await supabase.from("categories").insert({
        subject_id: subjectId,
        name: name.trim(),
        parent_id: parentId,
        order: siblings.length + 1,
      });
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => {
      const siblings = prev.categories.filter(
        (c) => c.subject_id === subjectId && c.parent_id === parentId
      );
      return appendDemoAudit(
        {
          ...prev,
          categories: [
            ...prev.categories,
            {
              id: `cat-${Date.now()}`,
              subject_id: subjectId,
              name: name.trim(),
              parent_id: parentId,
              order: siblings.length + 1,
            },
          ],
        },
        "Added category",
        name.trim()
      );
    });
    return { ok: true };
  };

  const uploadFile = async (input: {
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
  }): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    let finalUrl = input.url;
    let fileSize: number | undefined;
    let mimeType: string | undefined;

    if (supabase && input.localFile) {
      if (input.localFile.size > 25 * 1024 * 1024) {
        return { ok: false, error: "File exceeds 25 MB limit." };
      }
      const cat = deps.db.categories.find((c) => c.id === input.category_id);
      const sub = deps.db.subjects.find((s) => s.id === (input.subjectId ?? cat?.subject_id));
      const clsId = input.classId ?? sub?.class_id ?? deps.effectiveAdminClassId ?? "general";
      const subId = input.subjectId ?? sub?.id ?? "general";
      // Strictly {class_id}/{subject_id}/{filename}
      const path = `${clsId}/${subId}/${Date.now()}-${sanitizeFilename(input.localFile.name)}`;
      const { error: uploadErr } = await supabase.storage
        .from("school-files")
        .upload(path, input.localFile, { upsert: false });
      if (uploadErr) return { ok: false, error: uploadErr.message };
      finalUrl = `storage://school-files/${path}`;
      fileSize = input.localFile.size;
      mimeType = input.localFile.type;
    }

    if (supabase) {
      const catFiles = deps.db.files.filter((f) => f.category_id === input.category_id);
      const { error } = await supabase.from("files").insert({
        category_id: input.category_id,
        title: input.title,
        description: input.description ?? null,
        type: input.type,
        url: finalUrl,
        tags: input.tags,
        chapter: input.chapter ?? null,
        year: input.year ?? null,
        difficulty: input.difficulty ?? null,
        deadline: input.deadline ?? null,
        points: input.points,
        visibility: input.visibility,
        disable_download: input.disable_download ?? false,
        order: catFiles.length + 1,
        uploaded_by: deps.currentUser?.id,
        file_size: fileSize ?? null,
        mime_type: mimeType ?? null,
      });
      if (error) return { ok: false, error: error.message };
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Uploaded file",
        target: input.title,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const catFiles = prev.files.filter((f) => f.category_id === input.category_id);
      const newFile: StudyFile = {
        id: `file-${Date.now()}`,
        category_id: input.category_id,
        title: input.title,
        description: input.description,
        type: input.type,
        url: finalUrl,
        tags: input.tags,
        chapter: input.chapter,
        year: input.year,
        difficulty: input.difficulty,
        deadline: input.deadline,
        points: input.points,
        visibility: input.visibility,
        disable_download: input.disable_download,
        order: catFiles.length + 1,
        uploaded_by: deps.currentUser?.id ?? "usr-admin-10a",
        created_at: new Date().toISOString(),
        file_size: fileSize,
        mime_type: mimeType,
        demo_pages:
          input.type === "pdf"
            ? [`${input.title}\n\n${input.description || "Uploaded study material."}`]
            : undefined,
      };
      return appendDemoAudit(
        { ...prev, files: [newFile, ...prev.files] },
        "Uploaded file",
        input.title
      );
    });
    return { ok: true };
  };

  const updateFile = async (fileId: string, patch: Partial<StudyFile>): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("files").update(patch).eq("id", fileId);
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === fileId ? { ...f, ...patch } : f)),
    }));
    return { ok: true };
  };

  const postAnnouncement = async (input: {
    scope: "school" | "class";
    class_id: string | null;
    title: string;
    body: string;
    priority: AnnouncementPriority;
    pinned: boolean;
    expires_at?: string;
  }): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("announcements").insert({
        scope: input.scope,
        class_id: input.class_id,
        title: input.title,
        body: input.body,
        priority: input.priority,
        pinned: input.pinned,
        expires_at: input.expires_at ?? null,
        created_by: deps.currentUser?.id,
      });
      if (error) return { ok: false, error: error.message };
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Posted announcement",
        target: input.title,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    const newAnn: Announcement = {
      id: `ann-${Date.now()}`,
      ...input,
      created_by: deps.currentUser?.id ?? "usr-owner",
      created_at: new Date().toISOString(),
      read_by: deps.currentUser ? [deps.currentUser.id] : [],
    };
    deps.setDb((prev) =>
      appendDemoAudit(
        { ...prev, announcements: [newAnn, ...prev.announcements] },
        "Posted announcement",
        input.title
      )
    );
    return { ok: true };
  };

  const setDailyGoal = async (classId: string | null, target: number): Promise<ActionResult> => {
    const today = new Date().toISOString().slice(0, 10);
    const supabase = getSupabaseClient();
    if (supabase) {
      const existing = deps.db.daily_goals.find(
        (g) => g.class_id === classId && g.date === today
      );
      const { error } = existing
        ? await supabase.from("daily_goals").update({ target }).eq("id", existing.id)
        : await supabase.from("daily_goals").insert({
            class_id: classId,
            type: "complete_files",
            target,
            date: today,
          });
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const existingIdx = prev.daily_goals.findIndex(
        (g) => g.class_id === classId && g.date === today
      );
      const goals = [...prev.daily_goals];
      if (existingIdx >= 0) goals[existingIdx] = { ...goals[existingIdx], target };
      else
        goals.push({
          id: `goal-${Date.now()}`,
          class_id: classId,
          type: "complete_files",
          target,
          date: today,
        });
      return { ...prev, daily_goals: goals };
    });
    return { ok: true };
  };

  const sendReminder = async (studentId: string, message: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("notifications").insert({
        user_id: studentId,
        text: message,
      });
      if (error) return { ok: false, error: error.message };
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Sent reminder",
        target: studentId,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const target = prev.users.find((u) => u.id === studentId);
      return appendDemoAudit(
        {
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
        },
        "Sent reminder",
        target?.name ?? studentId
      );
    });
    return { ok: true };
  };

  const gradeSubmission = async (
    submissionId: string,
    marks: number,
    feedback: string
  ): Promise<ActionResult> => {
    const now = new Date().toISOString();
    const subm = (deps.db.submissions ?? []).find((s) => s.id === submissionId);
    const file = subm ? deps.db.files.find((f) => f.id === subm.file_id) : null;

    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("submissions")
        .update({ marks, feedback, status: "checked", checked_at: now })
        .eq("id", submissionId);
      if (error) return { ok: false, error: error.message };
      if (subm) {
        await supabase.from("notifications").insert({
          user_id: subm.user_id,
          text: `Your submission for "${file?.title ?? "Assignment"}" was checked: ${marks}/100.`,
        });
      }
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: `Checked submission (${marks}/100)`,
        target: file?.title ?? submissionId,
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) =>
      appendDemoAudit(
        {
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
        },
        `Checked submission (${marks}/100)`,
        file?.title ?? submissionId
      )
    );
    return { ok: true };
  };

  return {
    approveStudent,
    rejectOrBanStudent,
    createSubject,
    updateSubject,
    reorderSubjects,
    createCategory,
    uploadFile,
    updateFile,
    postAnnouncement,
    setDailyGoal,
    sendReminder,
    gradeSubmission,
  };
}
