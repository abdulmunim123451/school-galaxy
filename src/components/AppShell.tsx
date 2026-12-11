"use client";

import React from "react";
import {
  BookOpen,
  Home,
  LayoutDashboard,
  Newspaper,
  Shield,
  SlidersHorizontal,
  Trophy,
  User as UserIcon,
  LogOut,
  Moon,
  Sun,
  Eye,
  X,
  BarChart3,
  Users,
  ClipboardCheck,
  LineChart,
  WifiOff,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AppScreen } from "@/types/school";

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    db,
    currentUser,
    activeScreen,
    setActiveScreen,
    viewAsAdminClassId,
    exitViewAsAdmin,
    darkMode,
    toggleDarkMode,
    logout,
    isOnline,
  } = useSchool();

  if (!currentUser) return <>{children}</>;

  const isOwner = currentUser.role === "owner";
  const isAdmin = currentUser.role === "class_admin" || isOwner;
  const userClass = db.classes.find((c) => c.id === currentUser.class_id);
  const impersonatedClass = viewAsAdminClassId
    ? db.classes.find((c) => c.id === viewAsAdminClassId)
    : null;

  const unreadCount = db.announcements.filter(
    (a) =>
      (a.scope === "school" || a.class_id === currentUser.class_id) &&
      !a.read_by.includes(currentUser.id)
  ).length;

  const studentNav: Array<{ id: AppScreen; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "home", label: "Home", icon: <Home className="w-5 h-5" /> },
    { id: "library", label: "Library", icon: <BookOpen className="w-5 h-5" /> },
    { id: "ranking", label: "Ranking", icon: <Trophy className="w-5 h-5" /> },
    { id: "news", label: "News", icon: <Newspaper className="w-5 h-5" />, badge: unreadCount },
    { id: "profile", label: "Profile", icon: <UserIcon className="w-5 h-5" /> },
  ];

  const adminNav: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: "admin_dashboard", label: "Admin Dashboard", icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: "admin_subjects", label: "Subjects & Files", icon: <SlidersHorizontal className="w-5 h-5" /> },
    { id: "admin_students", label: "Student Performance", icon: <Users className="w-5 h-5" /> },
    { id: "admin_submissions", label: "Submissions & Stats", icon: <ClipboardCheck className="w-5 h-5" /> },
  ];

  const isLibraryActive =
    activeScreen === "library" || activeScreen === "subject" || activeScreen === "category";

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-page)] text-[var(--text-main)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[var(--bg-card)] border-r border-[var(--border-card)] z-30">
        <div className="p-5 border-b border-[var(--border-card)] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
              SG
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">{db.settings.school_name}</p>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {userClass ? userClass.name : "All Classes"}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-6 overflow-y-auto">
          <div>
            <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Study
            </p>
            <div className="space-y-1">
              {studentNav.map((item) => {
                const active =
                  item.id === "library" ? isLibraryActive : activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveScreen(item.id)}
                    className={`w-full sg-touch flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      active
                        ? "bg-[var(--accent-primary)] text-white"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <button
                onClick={() => setActiveScreen("progress")}
                className={`w-full sg-touch flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  activeScreen === "progress"
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                }`}
              >
                <BarChart3 className="w-5 h-5" />
                My Progress
              </button>
            </div>
          </div>

          {isAdmin && (
            <div>
              <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Class Admin
              </p>
              <div className="space-y-1">
                {adminNav.map((item) => {
                  const active = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveScreen(item.id)}
                      className={`w-full sg-touch flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[var(--accent-primary)] text-white"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isOwner && (
            <div>
              <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Owner
              </p>
              <div className="space-y-1">
                <button
                  onClick={() => setActiveScreen("owner_control")}
                  className={`w-full sg-touch flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    activeScreen === "owner_control"
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <Shield className="w-5 h-5" />
                  Control Center
                </button>
                <button
                  onClick={() => setActiveScreen("owner_analytics")}
                  className={`w-full sg-touch flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    activeScreen === "owner_analytics"
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <LineChart className="w-5 h-5" />
                  Analytics & Audit
                </button>
              </div>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-[var(--border-card)] space-y-2">
          <div className="flex items-center justify-between px-2">
            <button
              onClick={toggleDarkMode}
              className="sg-touch flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-main)] px-2 rounded-lg"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {darkMode ? "Light Mode" : "Dark Mode"}
            </button>
            <button
              onClick={logout}
              className="sg-touch flex items-center gap-1.5 text-xs font-semibold text-[var(--status-warning)] hover:opacity-80 px-2 rounded-lg"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-24 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-20 bg-[var(--bg-card)]/95 backdrop-blur border-b border-[var(--border-card)] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-primary)] text-white flex items-center justify-center font-extrabold text-xs shrink-0">
              SG
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">{db.settings.school_name}</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {userClass?.name ?? "School"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isAdmin && (
              <button
                onClick={() =>
                  setActiveScreen(
                    activeScreen === "admin_dashboard" ? "admin_subjects" : "admin_dashboard"
                  )
                }
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  activeScreen === "admin_dashboard" || activeScreen === "admin_subjects"
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-main)] border-[var(--border-card)]"
                }`}
              >
                Admin
              </button>
            )}
            {isOwner && (
              <button
                onClick={() => setActiveScreen("owner_control")}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  activeScreen === "owner_control"
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-main)] border-[var(--border-card)]"
                }`}
              >
                Owner
              </button>
            )}
          </div>
        </header>

        {/* Offline Mode Banner */}
        {!isOnline && (
          <div className="bg-[#FFF1CC] text-[#85600A] px-4 py-2 flex items-center justify-center gap-2 text-xs font-bold">
            <WifiOff className="w-4 h-4 shrink-0" />
            Offline Mode — Viewing cached & offline-saved materials
          </div>
        )}

        {/* Owner "View as admin" active banner */}
        {impersonatedClass && (
          <div className="bg-[var(--accent-primary)] text-white px-4 py-2.5 flex items-center justify-between gap-3 text-sm font-semibold">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 shrink-0" />
              <span>Viewing as Class Admin — {impersonatedClass.name}</span>
            </div>
            <button
              onClick={exitViewAsAdmin}
              className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Exit View
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-card)] border-t border-[var(--border-card)] px-2 py-1.5 flex items-center justify-around"
      >
        {studentNav.map((item) => {
          const active = item.id === "library" ? isLibraryActive : activeScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveScreen(item.id)}
              className={`relative sg-touch flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                active ? "text-[var(--accent-primary)]" : "text-[var(--text-secondary)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge ? (
                <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-[var(--status-warning)]" />
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
