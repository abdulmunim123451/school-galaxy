"use client";

import React, { useState } from "react";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  Eye,
  Home,
  LayoutDashboard,
  LineChart,
  LogOut,
  MoreHorizontal,
  RefreshCw,
  Settings,
  Shield,
  SlidersHorizontal,
  Trophy,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { useSchool } from "@/context/SchoolContext";
import { AppScreen } from "@/types/school";

interface NavItem {
  id: AppScreen;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    db,
    currentUser,
    activeScreen,
    setActiveScreen,
    viewAsAdminClassId,
    exitViewAsAdmin,
    logout,
    isOnline,
    dataError,
    dataLoading,
    refreshData,
  } = useSchool();

  const [moreOpen, setMoreOpen] = useState(false);

  if (!currentUser) return <>{children}</>;

  const isOwner = currentUser.role === "owner";
  const isAdmin = currentUser.role === "class_admin";
  const impersonatedClass = viewAsAdminClassId
    ? db.classes.find((c) => c.id === viewAsAdminClassId)
    : null;

  const unreadCount = db.announcements.filter(
    (a) =>
      (a.scope === "school" || a.class_id === currentUser.class_id) &&
      !a.read_by.includes(currentUser.id)
  ).length;

  const studentTabs: NavItem[] = [
    { id: "home", label: "Home", icon: <Home className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "library", label: "Library", icon: <BookOpen className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "ranking", label: "Ranking", icon: <Trophy className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "news", label: "News", icon: <Bell className="w-6 h-6" strokeWidth={1.8} />, badge: unreadCount },
    { id: "profile", label: "Profile", icon: <UserIcon className="w-6 h-6" strokeWidth={1.8} /> },
  ];

  const adminTabs: NavItem[] = [
    { id: "admin_dashboard", label: "Home", icon: <LayoutDashboard className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "admin_subjects", label: "Subjects", icon: <SlidersHorizontal className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "admin_students", label: "Students", icon: <Users className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "news", label: "Announce", icon: <Bell className="w-6 h-6" strokeWidth={1.8} />, badge: unreadCount },
  ];

  const ownerTabs: NavItem[] = [
    { id: "owner_control", label: "Classes", icon: <Shield className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "owner_analytics", label: "Analytics", icon: <LineChart className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "news", label: "Announce", icon: <Bell className="w-6 h-6" strokeWidth={1.8} />, badge: unreadCount },
    { id: "admin_students", label: "Users", icon: <Users className="w-6 h-6" strokeWidth={1.8} /> },
    { id: "profile", label: "Settings", icon: <Settings className="w-6 h-6" strokeWidth={1.8} /> },
  ];

  const desktopNav: NavItem[] = isOwner
    ? viewAsAdminClassId
      ? [
          ...adminTabs,
          { id: "admin_submissions", label: "Grading", icon: <ClipboardCheck className="w-5 h-5" strokeWidth={1.8} /> },
          { id: "owner_control", label: "Control Center", icon: <Shield className="w-5 h-5" strokeWidth={1.8} /> },
        ]
      : [
          ...ownerTabs,
          { id: "home", label: "Student Home", icon: <Home className="w-5 h-5" strokeWidth={1.8} /> },
          { id: "library", label: "Library", icon: <BookOpen className="w-5 h-5" strokeWidth={1.8} /> },
        ]
    : isAdmin
    ? [
        ...adminTabs,
        { id: "admin_submissions", label: "Grading", icon: <ClipboardCheck className="w-5 h-5" strokeWidth={1.8} /> },
        { id: "library", label: "Library", icon: <BookOpen className="w-5 h-5" strokeWidth={1.8} /> },
        { id: "profile", label: "Profile", icon: <UserIcon className="w-5 h-5" strokeWidth={1.8} /> },
      ]
    : studentTabs;

  const isActive = (id: AppScreen) => {
    if (id === "library") {
      return activeScreen === "library" || activeScreen === "subject" || activeScreen === "category";
    }
    return activeScreen === id;
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row text-[var(--text)]">
      {/* Desktop Floating Glass Sidebar (left 16, top 16, bottom 16, width 230, radius 22) */}
      <aside
        aria-label="Desktop Navigation"
        style={{ borderRadius: "var(--radius-hero)" }}
        className="hidden md:flex md:flex-col fixed left-4 top-4 bottom-4 w-[230px] glass p-4 z-30"
      >
        <div className="px-2 pt-1 pb-5">
          <p className="font-display text-[20px] font-bold text-[var(--accent)] truncate">
            {db.settings.school_name}
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {desktopNav.map((item) => {
            const active = isActive(item.id);
            return (
              <button
                key={item.id}
                onClick={() => setActiveScreen(item.id)}
                style={
                  active
                    ? { background: "rgba(139,124,255,0.35)", color: "#F4F6FF" }
                    : undefined
                }
                className={`w-full sg-touch flex items-center justify-between px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                  active ? "font-semibold" : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-white/5"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#5EE1F5]/20 text-[var(--accent)]">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-[var(--divider)]">
          <button
            onClick={() => void logout()}
            className="w-full sg-touch flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-[var(--danger)] hover:bg-white/5"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-[262px] flex flex-col min-h-screen pb-[104px] md:pb-10">
        {!isOnline && (
          <div className="mx-4 mt-3 glass px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-bold text-[var(--warning)]">
            <WifiOff className="w-4 h-4 shrink-0" />
            Offline Mode — Viewing cached materials
          </div>
        )}

        {impersonatedClass && (
          <div className="mx-4 sm:mx-6 mt-4 glass px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-[var(--accent)] font-bold min-w-0">
              <Eye className="w-4 h-4 shrink-0" />
              <span className="truncate">Viewing as Class Admin — {impersonatedClass.name}</span>
            </div>
            <button
              onClick={exitViewAsAdmin}
              className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1 min-h-[36px]"
            >
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        )}

        {dataError && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 glass px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--danger)]"
          >
            <span>{dataError}</span>
            <button
              onClick={() => void refreshData()}
              disabled={dataLoading}
              className="inline-flex items-center gap-1 underline shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? "animate-spin" : ""}`} />
              Retry
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1100px] mx-auto px-5 md:px-7 pt-5 md:pt-7">
          {children}
        </main>
      </div>

      {/* Mobile Admin "More" Bottom Sheet */}
      {moreOpen && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          className="md:hidden fixed inset-0 z-40 bg-black/50 flex items-end p-3 pb-[92px]"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full glass p-4 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] px-2">
              More Admin Tools
            </p>
            <button
              onClick={() => {
                setActiveScreen("admin_submissions");
                setMoreOpen(false);
              }}
              className="w-full sg-touch px-3 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <ClipboardCheck className="w-5 h-5 text-[var(--accent)]" />
              Submissions & Grading
            </button>
            <button
              onClick={() => {
                setActiveScreen("library");
                setMoreOpen(false);
              }}
              className="w-full sg-touch px-3 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <BookOpen className="w-5 h-5 text-[var(--accent)]" />
              Browse Class Library
            </button>
            <button
              onClick={() => {
                setActiveScreen("profile");
                setMoreOpen(false);
              }}
              className="w-full sg-touch px-3 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-semibold"
            >
              <UserIcon className="w-5 h-5 text-[var(--accent)]" />
              Profile & Settings
            </button>
          </div>
        </div>
      )}

      {/* Mobile Floating Glass Bottom Tab Bar (left 12, right 12, bottom 14, height 68, radius 24) */}
      <nav
        aria-label="Mobile Navigation"
        style={{ borderRadius: "var(--radius-tabbar)" }}
        className="md:hidden fixed left-3 right-3 bottom-[14px] h-[68px] z-30 glass px-2 flex items-center justify-around"
      >
        {(isOwner ? ownerTabs : isAdmin ? adminTabs : studentTabs).map((item) => {
          const active = isActive(item.id);
          return (
            <button
              key={item.id}
              onClick={() => {
                setMoreOpen(false);
                setActiveScreen(item.id);
              }}
              className={`relative sg-touch flex flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold transition-colors ${
                active ? "text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge ? (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[var(--accent)]" />
              ) : null}
            </button>
          );
        })}

        {isAdmin && (
          <button
            onClick={() => setMoreOpen((o) => !o)}
            className={`sg-touch flex flex-col items-center justify-center gap-1 px-2 text-[11px] font-semibold ${
              moreOpen ? "text-[var(--accent)]" : "text-[var(--muted)]"
            }`}
          >
            <MoreHorizontal className="w-6 h-6" strokeWidth={1.8} />
            <span>More</span>
          </button>
        )}
      </nav>
    </div>
  );
}
