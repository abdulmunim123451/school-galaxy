import { DemoDatabase } from "@/data/seed";
import { getSupabaseClient } from "@/lib/supabase/client";
import { clearUserOfflineCache } from "@/lib/offlineCache";
import { User } from "@/types/school";

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export function createAuthActions(deps: {
  db: DemoDatabase;
  setDb: React.Dispatch<React.SetStateAction<DemoDatabase>>;
  currentUserId: string | null;
  setCurrentUserId: React.Dispatch<React.SetStateAction<string | null>>;
  loadSupabaseData: (uid: string) => Promise<void>;
  demoAllowed: boolean;
  authUserKey: string;
}) {
  const loginWithCredentials = async (
    email: string,
    password: string
  ): Promise<ActionResult> => {
    if (!password || password.length < 6) {
      return { ok: false, error: "Please enter your password (6+ characters)." };
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? "Invalid email or password." };
      }
      deps.setCurrentUserId(data.user.id);
      await deps.loadSupabaseData(data.user.id);
      return { ok: true };
    }

    if (!deps.demoAllowed) {
      return { ok: false, error: "Supabase is not configured." };
    }

    const found = deps.db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!found) {
      return { ok: false, error: "No account found with that email." };
    }
    if (found.status === "banned") {
      return { ok: false, error: "This account has been suspended by the school owner." };
    }
    deps.setCurrentUserId(found.id);
    localStorage.setItem(deps.authUserKey, found.id);
    return { ok: true };
  };

  const signupWithClassCode = async (input: {
    name: string;
    email: string;
    password: string;
    studentId?: string;
    classCode: string;
  }): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (supabase) {
      // 1. Validate invite code via lookup_class_by_code RPC
      const { data: clsRows, error: lookupErr } = await supabase.rpc(
        "lookup_class_by_code",
        { invite_code: input.classCode.trim() }
      );
      if (lookupErr || !clsRows || clsRows.length === 0) {
        return {
          ok: false,
          error: "Invalid or disabled class code. Ask your Class Admin or Owner.",
        };
      }
      const matchedClassId = String(clsRows[0].id);

      // 2. Create auth user
      const redirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            full_name: input.name.trim(),
            student_id: input.studentId?.trim() || null,
          },
        },
      });
      if (signUpErr || !signUpData.user) {
        return { ok: false, error: signUpErr?.message ?? "Could not create account." };
      }

      // 3. Create pending profile row tied to the looked-up class_id
      if (signUpData.session) {
        const { error: insertErr } = await supabase.from("users").insert({
          id: signUpData.user.id,
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          student_id: input.studentId?.trim() || null,
          role: "student",
          class_id: matchedClassId,
          xp: 0,
          level: "Cadet",
          streak: 0,
          status: "pending",
        });
        if (insertErr && !insertErr.message.includes("duplicate")) {
          return { ok: false, error: insertErr.message };
        }
        deps.setCurrentUserId(signUpData.user.id);
        await deps.loadSupabaseData(signUpData.user.id);
        return { ok: true };
      }

      return {
        ok: true,
        message: "Check your email to confirm your account, then sign in.",
      };
    }

    // Demo fallback when Supabase is not configured
    const cls = deps.db.classes.find(
      (c) =>
        c.code.toUpperCase() === input.classCode.trim().toUpperCase() &&
        c.code_active !== false
    );
    if (!cls) {
      return { ok: false, error: "Invalid class code." };
    }
    if (
      deps.db.users.some(
        (u) => u.email.toLowerCase() === input.email.trim().toLowerCase()
      )
    ) {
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
    deps.setDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    deps.setCurrentUserId(newUser.id);
    localStorage.setItem(deps.authUserKey, newUser.id);
    return { ok: true };
  };

  const sendPasswordReset = async (email: string): Promise<ActionResult> => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { ok: false, error: "Password reset requires Supabase to be configured." };
    }
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/reset-password`
        : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: "Password reset link sent! Check your email inbox." };
  };

  const logout = async () => {
    const uid = deps.currentUserId;
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(deps.authUserKey);
    }
    if (uid) {
      await clearUserOfflineCache(uid);
    }
    deps.setCurrentUserId(null);
  };

  return { loginWithCredentials, signupWithClassCode, sendPasswordReset, logout };
}
