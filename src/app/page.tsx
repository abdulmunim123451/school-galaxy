"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SchoolProvider, useSchool } from "@/context/SchoolContext";
import { AppShell } from "@/components/AppShell";
import { PdfViewerModal } from "@/components/PdfViewerModal";
import { AuthScreen } from "@/components/screens/AuthScreen";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { LibraryScreen } from "@/components/screens/LibraryScreen";
import { SubjectScreen } from "@/components/screens/SubjectScreen";
import { CategoryScreen } from "@/components/screens/CategoryScreen";
import { AdminDashboardScreen } from "@/components/screens/AdminDashboardScreen";
import { AdminSubjectsScreen } from "@/components/screens/AdminSubjectsScreen";
import { AdminStudentsScreen } from "@/components/screens/AdminStudentsScreen";
import { AdminSubmissionsScreen } from "@/components/screens/AdminSubmissionsScreen";
import { OwnerControlScreen } from "@/components/screens/OwnerControlScreen";
import { OwnerAnalyticsScreen } from "@/components/screens/OwnerAnalyticsScreen";
import { LeaderboardScreen } from "@/components/screens/LeaderboardScreen";
import { MyProgressScreen } from "@/components/screens/MyProgressScreen";
import {
  NewsTabScreen,
  ProfileTabScreen,
} from "@/components/screens/SecondaryTabs";

function SchoolAppContent() {
  const { currentUser, authLoading, activeScreen } = useSchool();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass px-6 py-5 text-sm font-bold text-[var(--muted)]">
          Loading School Galaxy...
        </div>
      </div>
    );
  }

  if (!currentUser || currentUser.status !== "active") {
    return <AuthScreen />;
  }

  const renderScreen = () => {
    switch (activeScreen) {
      case "home":
        return <HomeScreen />;
      case "library":
        return <LibraryScreen />;
      case "subject":
        return <SubjectScreen />;
      case "category":
        return <CategoryScreen />;
      case "ranking":
        return <LeaderboardScreen />;
      case "progress":
        return <MyProgressScreen />;
      case "news":
        return <NewsTabScreen />;
      case "profile":
        return <ProfileTabScreen />;
      case "admin_dashboard":
        return <AdminDashboardScreen />;
      case "admin_subjects":
        return <AdminSubjectsScreen />;
      case "admin_students":
        return <AdminStudentsScreen />;
      case "admin_submissions":
        return <AdminSubmissionsScreen />;
      case "owner_control":
        return <OwnerControlScreen />;
      case "owner_analytics":
        return <OwnerAnalyticsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeScreen}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
        >
          {renderScreen()}
        </motion.div>
      </AnimatePresence>
      <PdfViewerModal />
    </AppShell>
  );
}

export default function Page() {
  return (
    <SchoolProvider>
      <SchoolAppContent />
    </SchoolProvider>
  );
}
