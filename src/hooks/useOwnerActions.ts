import { DemoDatabase } from "@/data/seed";
import { getSupabaseClient } from "@/lib/supabase/client";
import { SchoolClass, User, UserRole, getLevelForXp } from "@/types/school";
import { ActionResult } from "./useAuthActions";

export function createOwnerActions(deps: {
  db: DemoDatabase;
  setDb: React.Dispatch<React.SetStateAction<DemoDatabase>>;
  currentUser: User | null;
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

  const createClass = async (name: string, code: string): Promise<ActionResult> => {
    const cleanCode = code.trim().toUpperCase();
    if (!name.trim() || !cleanCode) {
      return { ok: false, error: "Class name and invite code are required." };
    }
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("classes").insert({
        name: name.trim(),
        code: cleanCode,
        code_active: true,
      });
      if (error) return { ok: false, error: error.message };
      await supabase.from("audit_log").insert({
        user_id: deps.currentUser?.id,
        action: "Created class",
        target: name.trim(),
      });
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    if (deps.db.classes.some((c) => c.code.toUpperCase() === cleanCode)) {
      return { ok: false, error: "That class code is already in use." };
    }
    const newCls: SchoolClass = {
      id: `cls-${Date.now()}`,
      name: name.trim(),
      code: cleanCode,
      code_active: true,
      created_at: new Date().toISOString(),
    };
    deps.setDb((prev) =>
      appendDemoAudit({ ...prev, classes: [...prev.classes, newCls] }, "Created class", newCls.name)
    );
    return { ok: true };
  };

  const deleteClass = async (classId: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("classes").delete().eq("id", classId);
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => {
      const target = prev.classes.find((c) => c.id === classId);
      return appendDemoAudit(
        {
          ...prev,
          classes: prev.classes.filter((c) => c.id !== classId),
          class_admins: prev.class_admins.filter((ca) => ca.class_id !== classId),
        },
        "Deleted class",
        target?.name ?? classId
      );
    });
    return { ok: true };
  };

  const rotateClassCode = async (
    classId: string,
    newCode?: string,
    active = true
  ): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc("rotate_class_code", {
        p_class_id: classId,
        p_new_code: newCode ?? null,
        p_active: active,
      });
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true, message: `Invite code updated: ${data}` };
    }

    const generated =
      newCode?.trim().toUpperCase() ||
      `SG-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    deps.setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, code: generated, code_active: active } : c
      ),
    }));
    return { ok: true, message: `Invite code updated: ${generated}` };
  };

  const assignClassAdmin = async (userId: string, classId: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("class_admins")
        .upsert({ user_id: userId, class_id: classId }, { onConflict: "user_id,class_id" });
      if (error) return { ok: false, error: error.message };
      const target = deps.db.users.find((u) => u.id === userId);
      if (target?.role !== "owner") {
        await supabase
          .from("users")
          .update({ role: "class_admin", class_id: classId, status: "active" })
          .eq("id", userId);
      }
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const cls = prev.classes.find((c) => c.id === classId);
      const already = prev.class_admins.some(
        (ca) => ca.user_id === userId && ca.class_id === classId
      );
      return appendDemoAudit(
        {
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
        },
        "Assigned Class Admin",
        `${user?.name ?? userId} -> ${cls?.name ?? classId}`
      );
    });
    return { ok: true };
  };

  const removeClassAdmin = async (userId: string, classId: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("class_admins")
        .delete()
        .eq("user_id", userId)
        .eq("class_id", classId);
      if (error) return { ok: false, error: error.message };
      const stillAdmin = deps.db.class_admins.some(
        (ca) => ca.user_id === userId && ca.class_id !== classId
      );
      const target = deps.db.users.find((u) => u.id === userId);
      if (!stillAdmin && target?.role !== "owner") {
        await supabase.from("users").update({ role: "student" }).eq("id", userId);
      }
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const remaining = prev.class_admins.filter(
        (ca) => !(ca.user_id === userId && ca.class_id === classId)
      );
      const stillAdminAnywhere = remaining.some((ca) => ca.user_id === userId);
      return appendDemoAudit(
        {
          ...prev,
          class_admins: remaining,
          users: prev.users.map((u) =>
            u.id === userId && u.role !== "owner" && !stillAdminAnywhere
              ? { ...u, role: "student" }
              : u
          ),
        },
        "Removed Class Admin",
        user?.name ?? userId
      );
    });
    return { ok: true };
  };

  const moveStudentToClass = async (
    userId: string,
    targetClassId: string
  ): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("users")
        .update({ class_id: targetClassId })
        .eq("id", userId);
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => {
      const user = prev.users.find((u) => u.id === userId);
      const cls = prev.classes.find((c) => c.id === targetClassId);
      return appendDemoAudit(
        {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId ? { ...u, class_id: targetClassId } : u
          ),
        },
        "Moved student",
        `${user?.name ?? userId} -> ${cls?.name ?? targetClassId}`
      );
    });
    return { ok: true };
  };

  const updateSchoolSettings = async (patch: {
    school_name?: string;
    accent_color?: string;
    logo_url?: string;
  }): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase
        .from("school_settings")
        .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() });
      if (error) return { ok: false, error: error.message };
      if (deps.currentUser) await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }
    deps.setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    return { ok: true };
  };

  const adjustStudentXp = async (studentId: string, delta: number): Promise<ActionResult> => {
    if (deps.currentUser?.role !== "owner") {
      return { ok: false, error: "Only the school owner can adjust XP." };
    }
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.rpc("owner_adjust_xp", {
        p_target_user_id: studentId,
        p_delta: delta,
      });
      if (error) return { ok: false, error: error.message };
      await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    deps.setDb((prev) => {
      const target = prev.users.find((u) => u.id === studentId);
      return appendDemoAudit(
        {
          ...prev,
          users: prev.users.map((u) => {
            if (u.id !== studentId) return u;
            const nextXp = Math.max(0, u.xp + delta);
            return { ...u, xp: nextXp, level: getLevelForXp(nextXp) };
          }),
        },
        `Adjusted XP (${delta >= 0 ? `+${delta}` : delta})`,
        target?.name ?? studentId
      );
    });
    return { ok: true };
  };

  return {
    createClass,
    deleteClass,
    rotateClassCode,
    assignClassAdmin,
    removeClassAdmin,
    moveStudentToClass,
    updateSchoolSettings,
    adjustStudentXp,
  };
}
