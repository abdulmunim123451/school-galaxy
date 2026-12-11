import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getLevelForXp } from "@/types/school";
import {
  cacheFileOffline,
  clearUserOfflineCache,
  formatBytes,
  listOfflineMeta,
  removeOfflineFile,
} from "@/lib/offlineCache";
import { isDemoModeAllowed } from "@/lib/supabase/client";
import { SchoolProvider, useSchool } from "@/context/SchoolContext";
import { AuthScreen } from "@/components/screens/AuthScreen";
import { LeaderboardScreen } from "@/components/screens/LeaderboardScreen";

// Ensure tests run in controlled local mode without hitting live Supabase
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

function TestHarness({ onReady }: { onReady?: (ctx: ReturnType<typeof useSchool>) => void }) {
  const ctx = useSchool();
  React.useEffect(() => {
    onReady?.(ctx);
  }, [ctx, onReady]);
  return (
    <div>
      <span data-testid="user-name">{ctx.currentUser?.name ?? "none"}</span>
      <span data-testid="user-xp">{ctx.currentUser?.xp ?? 0}</span>
      <span data-testid="user-role">{ctx.currentUser?.role ?? "guest"}</span>
      <span data-testid="view-as">{ctx.viewAsAdminClassId ?? "none"}</span>
    </div>
  );
}

describe("School Galaxy — Core Logic & Security", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("computes XP levels accurately across all 5 tiers", () => {
    expect(getLevelForXp(0)).toBe("Cadet");
    expect(getLevelForXp(299)).toBe("Cadet");
    expect(getLevelForXp(300)).toBe("Pilot");
    expect(getLevelForXp(700)).toBe("Commander");
    expect(getLevelForXp(1200)).toBe("Captain");
    expect(getLevelForXp(2000)).toBe("Galaxy Master");
  });

  it("disables demo mode whenever Supabase is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    expect(isDemoModeAllowed()).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(isDemoModeAllowed()).toBe(true);
  });

  it("prevents duplicate XP on repeated file completion (anti-cheat)", async () => {
    let latestCtx!: ReturnType<typeof useSchool>;
    render(
      <SchoolProvider>
        <TestHarness onReady={(c) => (latestCtx = c)} />
      </SchoolProvider>
    );

    latestCtx.loginAsDemoUser("usr-student-1");
    await waitFor(() => expect(screen.getByTestId("user-name")).toHaveTextContent("Maya Lin"));

    const startXp = Number(screen.getByTestId("user-xp").textContent);
    const first = await latestCtx.markFileCompleted("file-3");
    expect(first.xpAwarded).toBeGreaterThan(0);

    await waitFor(() =>
      expect(Number(screen.getByTestId("user-xp").textContent)).toBe(startXp + first.xpAwarded)
    );
    await waitFor(() =>
      expect(latestCtx.getFileProgress("file-3")?.status).toBe("completed")
    );

    const duplicate = await latestCtx.markFileCompleted("file-3");
    expect(duplicate.xpAwarded).toBe(0);
    expect(Number(screen.getByTestId("user-xp").textContent)).toBe(startXp + first.xpAwarded);
  });

  it("blocks students from adjusting XP or entering Owner View-as-Admin", async () => {
    let latestCtx!: ReturnType<typeof useSchool>;
    render(
      <SchoolProvider>
        <TestHarness onReady={(c) => (latestCtx = c)} />
      </SchoolProvider>
    );

    latestCtx.loginAsDemoUser("usr-student-1");
    await waitFor(() => expect(screen.getByTestId("user-role")).toHaveTextContent("student"));

    const xpRes = await latestCtx.adjustStudentXp("usr-student-2", 500);
    expect(xpRes.ok).toBe(false);
    expect(xpRes.error).toMatch(/owner/i);

    latestCtx.enterViewAsAdmin("cls-10a");
    expect(screen.getByTestId("view-as")).toHaveTextContent("none");
  });

  it("validates class invite code on signup and places student in pending state", async () => {
    let latestCtx!: ReturnType<typeof useSchool>;
    render(
      <SchoolProvider>
        <TestHarness onReady={(c) => (latestCtx = c)} />
      </SchoolProvider>
    );

    const bad = await latestCtx.signupWithClassCode({
      name: "Test Student",
      email: "test@schoolgalaxy.edu",
      password: "password123",
      classCode: "WRONG-CODE",
    });
    expect(bad.ok).toBe(false);

    const good = await latestCtx.signupWithClassCode({
      name: "Test Student",
      email: "test@schoolgalaxy.edu",
      password: "password123",
      classCode: "GALAXY10A",
    });
    expect(good.ok).toBe(true);
    await waitFor(() =>
      expect(latestCtx.currentUser?.status).toBe("pending")
    );
  });
});

describe("School Galaxy — Auth, Leaderboard Privacy & Offline Cache", () => {
  it("renders AuthScreen with Forgot Password and Waiting for Approval state", async () => {
    render(
      <SchoolProvider>
        <AuthScreen />
      </SchoolProvider>
    );

    expect(screen.getAllByText("Sign In").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Forgot password?")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Nadia Patel"));
    await waitFor(() =>
      expect(screen.getByText("Waiting for Approval")).toBeInTheDocument()
    );
  });

  it("renders Leaderboard without exposing classmates' email or student ID", async () => {
    let latestCtx!: ReturnType<typeof useSchool>;
    render(
      <SchoolProvider>
        <TestHarness onReady={(c) => (latestCtx = c)} />
        <LeaderboardScreen />
      </SchoolProvider>
    );

    latestCtx.loginAsDemoUser("usr-student-1");
    await waitFor(() => expect(screen.getByText(/Ethan Brooks/)).toBeInTheDocument());

    expect(screen.queryByText("ethan.b@schoolgalaxy.edu")).not.toBeInTheDocument();
    expect(screen.queryByText("SG-112")).not.toBeInTheDocument();
  });

  it("stores and cleans up user-scoped offline metadata safely", async () => {
    const meta = await cacheFileOffline(
      "user-a",
      "file-101",
      "Algebra Notes",
      "demo://algebra",
      "Sample offline content"
    );
    expect(meta.sizeBytes).toBeGreaterThan(0);
    expect(formatBytes(meta.sizeBytes)).toMatch(/B|KB/);
    expect(listOfflineMeta("user-a")).toHaveLength(1);
    expect(listOfflineMeta("user-b")).toHaveLength(0);

    await removeOfflineFile("user-a", "file-101");
    expect(listOfflineMeta("user-a")).toHaveLength(0);

    await cacheFileOffline("user-a", "file-102", "Notes 2", "demo://n2", "abc");
    await clearUserOfflineCache("user-a");
    expect(listOfflineMeta("user-a")).toHaveLength(0);
  });
});
