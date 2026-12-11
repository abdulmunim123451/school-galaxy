import { DemoDatabase } from "@/data/seed";
import { getSupabaseClient } from "@/lib/supabase/client";
import { FileProgress, User, getLevelForXp } from "@/types/school";
import { ActionResult } from "./useAuthActions";

const SIGNED_URL_TTL_SECONDS = 120; // Short-lived 2-minute signed URLs

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function createProgressActions(deps: {
  db: DemoDatabase;
  setDb: React.Dispatch<React.SetStateAction<DemoDatabase>>;
  currentUser: User | null;
  loadSupabaseData: (uid: string) => Promise<void>;
  setDataError: (msg: string | null) => void;
}) {
  const getSignedFileUrl = async (rawUrl: string): Promise<string | null> => {
    if (!rawUrl.startsWith("storage://school-files/")) {
      return rawUrl;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const objectPath = rawUrl.replace("storage://school-files/", "");
    const { data, error } = await supabase.storage
      .from("school-files")
      .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  };

  const updateFileProgress = async (
    fileId: string,
    patch: Partial<Pick<FileProgress, "status" | "last_page" | "time_spent" | "bookmarked">>
  ) => {
    if (!deps.currentUser) return;
    const now = new Date().toISOString();
    const existing = deps.db.progress.find(
      (p) => p.file_id === fileId && p.user_id === deps.currentUser!.id
    );

    const supabase = getSupabaseClient();
    if (supabase) {
      const payload = {
        user_id: deps.currentUser.id,
        file_id: fileId,
        status: patch.status ?? existing?.status ?? "opened",
        last_page: patch.last_page ?? existing?.last_page ?? 1,
        time_spent: patch.time_spent ?? existing?.time_spent ?? 0,
        bookmarked: patch.bookmarked ?? existing?.bookmarked ?? false,
        updated_at: now,
      };
      const { error } = await supabase
        .from("progress")
        .upsert(payload, { onConflict: "user_id,file_id" });
      if (error) {
        deps.setDataError(error.message);
        return;
      }
    }

    deps.setDb((prev) => {
      const idx = prev.progress.findIndex(
        (p) => p.file_id === fileId && p.user_id === deps.currentUser!.id
      );
      if (idx === -1) {
        return {
          ...prev,
          progress: [
            ...prev.progress,
            {
              user_id: deps.currentUser!.id,
              file_id: fileId,
              status: patch.status ?? "opened",
              last_page: patch.last_page ?? 1,
              time_spent: patch.time_spent ?? 0,
              xp_awarded: 0,
              bookmarked: patch.bookmarked ?? false,
              updated_at: now,
            },
          ],
        };
      }
      const next = [...prev.progress];
      next[idx] = { ...next[idx], ...patch, updated_at: now };
      return { ...prev, progress: next };
    });
  };

  const markFileCompleted = async (
    fileId: string
  ): Promise<{ xpAwarded: number; error?: string }> => {
    if (!deps.currentUser) return { xpAwarded: 0, error: "Not signed in" };
    const file = deps.db.files.find((f) => f.id === fileId);
    if (!file) return { xpAwarded: 0, error: "File not found" };

    const supabase = getSupabaseClient();
    if (supabase) {
      // Award XP strictly via complete_file RPC and refresh from server result
      const { data, error } = await supabase.rpc("complete_file", {
        target_file_id: fileId,
      });
      if (error) {
        return { xpAwarded: 0, error: error.message };
      }
      const row = Array.isArray(data) ? data[0] : data;
      const awarded = Number(row?.xp_awarded ?? 0);
      await deps.loadSupabaseData(deps.currentUser.id);
      return { xpAwarded: awarded };
    }

    // Demo fallback when Supabase is not configured
    const now = new Date().toISOString();
    const existingSync = deps.db.progress.find(
      (p) => p.file_id === fileId && p.user_id === deps.currentUser!.id
    );
    const xpToAward =
      existingSync && existingSync.xp_awarded > 0 ? 0 : file.points;

    deps.setDb((prev) => {
      const existing = prev.progress.find(
        (p) => p.file_id === fileId && p.user_id === deps.currentUser!.id
      );
      const alreadyAwarded = existing && existing.xp_awarded > 0;
      const awarded = alreadyAwarded ? 0 : file.points;

      const idx = prev.progress.findIndex(
        (p) => p.file_id === fileId && p.user_id === deps.currentUser!.id
      );
      const updatedProgress = [...prev.progress];
      if (idx === -1) {
        updatedProgress.push({
          user_id: deps.currentUser!.id,
          file_id: fileId,
          status: "completed",
          last_page: 1,
          time_spent: 60,
          completed_at: now,
          xp_awarded: awarded,
          bookmarked: false,
          updated_at: now,
        });
      } else {
        updatedProgress[idx] = {
          ...updatedProgress[idx],
          status: "completed",
          completed_at: updatedProgress[idx].completed_at ?? now,
          xp_awarded:
            existing && existing.xp_awarded > 0 ? existing.xp_awarded : awarded,
          updated_at: now,
        };
      }

      const updatedUsers = prev.users.map((u) => {
        if (u.id !== deps.currentUser!.id || awarded === 0) return u;
        const newXp = u.xp + awarded;
        return { ...u, xp: newXp, level: getLevelForXp(newXp), last_active_at: now };
      });

      return { ...prev, progress: updatedProgress, users: updatedUsers };
    });

    return { xpAwarded: xpToAward };
  };

  const submitAssignment = async (
    fileId: string,
    fileName: string,
    uploadUrl: string,
    localFile?: File
  ): Promise<ActionResult> => {
    if (!deps.currentUser) return { ok: false, error: "Not signed in" };
    const supabase = getSupabaseClient();
    let finalUrl = uploadUrl;
    let fileSize: number | undefined;

    if (supabase) {
      if (!localFile) {
        return { ok: false, error: "Please select a PDF or image file to submit." };
      }
      if (localFile.size > 15 * 1024 * 1024) {
        return { ok: false, error: "Submission file must be 15 MB or less." };
      }
      const clsId = deps.currentUser.class_id ?? "unassigned";
      const path = `submissions/${clsId}/${deps.currentUser.id}/${Date.now()}-${sanitizeFilename(
        localFile.name
      )}`;
      const { error: uploadErr } = await supabase.storage
        .from("school-files")
        .upload(path, localFile, { upsert: false });
      if (uploadErr) return { ok: false, error: uploadErr.message };
      finalUrl = `storage://school-files/${path}`;
      fileSize = localFile.size;

      const { error } = await supabase.from("submissions").insert({
        user_id: deps.currentUser.id,
        file_id: fileId,
        file_name: fileName,
        upload_url: finalUrl,
        file_size: fileSize ?? null,
        max_marks: 100,
        status: "submitted",
      });
      if (error) return { ok: false, error: error.message };
      await deps.loadSupabaseData(deps.currentUser.id);
      return { ok: true };
    }

    const now = new Date().toISOString();
    deps.setDb((prev) => ({
      ...prev,
      submissions: [
        {
          id: `subm-${Date.now()}`,
          user_id: deps.currentUser!.id,
          file_id: fileId,
          file_name: fileName,
          upload_url: finalUrl,
          max_marks: 100,
          status: "submitted",
          created_at: now,
        },
        ...(prev.submissions ?? []),
      ],
    }));
    return { ok: true };
  };

  return {
    getSignedFileUrl,
    updateFileProgress,
    markFileCompleted,
    submitAssignment,
  };
}
