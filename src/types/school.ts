export type UserRole = "owner" | "class_admin" | "student";
export type UserStatus = "pending" | "active" | "banned";
export type UserLevel = "Cadet" | "Pilot" | "Commander" | "Captain" | "Galaxy Master";

export type SubjectColorKey =
  | "mathematics"
  | "physics"
  | "english"
  | "chemistry"
  | "biology"
  | "history";

export const SUBJECT_COLORS: Record<
  SubjectColorKey,
  { label: string; bg: string; text: string }
> = {
  mathematics: { label: "Mathematics Blue", bg: "#E3E8FF", text: "#2B3FB8" },
  physics: { label: "Physics Cyan", bg: "#D9F3F7", text: "#0B5F70" },
  english: { label: "English Rose", bg: "#FCE4EE", text: "#9D1F55" },
  chemistry: { label: "Chemistry Green", bg: "#DDF5E6", text: "#1B6B3E" },
  biology: { label: "Biology Amber", bg: "#FFF1CC", text: "#85600A" },
  history: { label: "History Coral", bg: "#FFE3DC", text: "#A13A1F" },
};

export const DEFAULT_CATEGORY_NAMES = [
  "Books",
  "Notes",
  "Assignments",
  "Worksheets",
  "Past Papers",
  "Model Papers",
] as const;

export interface SchoolSettings {
  school_name: string;
  logo_url?: string;
  accent_color: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  code: string;
  code_active?: boolean;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  student_id?: string;
  role: UserRole;
  class_id: string | null;
  avatar?: string;
  xp: number;
  level: UserLevel;
  streak: number;
  status: UserStatus;
  last_active_at: string;
}

export interface ClassAdmin {
  user_id: string;
  class_id: string;
}

export interface Subject {
  id: string;
  class_id: string;
  name: string;
  color: SubjectColorKey;
  order: number;
  hidden: boolean;
}

export interface Category {
  id: string;
  subject_id: string;
  name: string;
  parent_id: string | null;
  order: number;
}

export type FileType = "pdf" | "image" | "link";
export type FileVisibility = "visible" | "hidden" | "scheduled" | "archived";
export type FileDifficulty = "easy" | "medium" | "hard";

export interface StudyFile {
  id: string;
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
  order: number;
  uploaded_by: string;
  created_at: string;
  file_size?: number;
  mime_type?: string;
  /** Optional demo pages for built-in PDF viewer when no external PDF URL is provided */
  demo_pages?: string[];
}

export interface LeaderboardEntry {
  user_id: string;
  name: string;
  avatar?: string;
  class_id: string | null;
  xp: number;
  level: UserLevel;
  streak: number;
  is_me: boolean;
}

export type ProgressStatus = "not_started" | "opened" | "completed";

export interface FileProgress {
  user_id: string;
  file_id: string;
  status: ProgressStatus;
  last_page: number;
  time_spent: number; // seconds
  completed_at?: string;
  xp_awarded: number;
  bookmarked: boolean;
  updated_at: string;
}

export type AnnouncementPriority = "normal" | "important" | "urgent";

export interface Announcement {
  id: string;
  scope: "school" | "class";
  class_id: string | null;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  pinned: boolean;
  expires_at?: string;
  created_by: string;
  created_at: string;
  read_by: string[];
}

export interface DailyGoal {
  id: string;
  class_id: string | null;
  type: "complete_files" | "complete_assignments" | "earn_xp";
  target: number;
  date: string;
}

export interface AuditLogEntry {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  target: string;
  time: string;
}

export type AppScreen =
  | "home"
  | "library"
  | "subject"
  | "category"
  | "ranking"
  | "progress"
  | "news"
  | "profile"
  | "admin_dashboard"
  | "admin_subjects"
  | "admin_students"
  | "admin_submissions"
  | "owner_control"
  | "owner_analytics";

export interface Submission {
  id: string;
  user_id: string;
  file_id: string;
  file_name: string;
  upload_url: string;
  marks?: number;
  max_marks: number;
  feedback?: string;
  status: "submitted" | "checked";
  created_at: string;
  checked_at?: string;
}

export interface AnnouncementReaction {
  announcement_id: string;
  user_id: string;
  reaction: string;
}

export interface Badge {
  id: string;
  name: string;
  rule: string;
  icon: string;
}

export interface UserBadge {
  user_id: string;
  badge_id: string;
  awarded_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  text: string;
  read: boolean;
  created_at: string;
}

export function getLevelForXp(xp: number): UserLevel {
  if (xp >= 2000) return "Galaxy Master";
  if (xp >= 1200) return "Captain";
  if (xp >= 700) return "Commander";
  if (xp >= 300) return "Pilot";
  return "Cadet";
}
