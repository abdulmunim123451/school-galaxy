-- ============================================================================
-- School Galaxy — Full PostgreSQL Schema & Row-Level Security (RLS) Policies
-- ============================================================================
-- Run this in Supabase SQL Editor.
-- Covers all tables in Section 9, Role-Based Access Control (Section 1 & 7),
-- private Storage bucket policies, soft-delete, audit logging, and anti-cheat.

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. CORE TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.school_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  school_name TEXT NOT NULL DEFAULT 'School Galaxy',
  logo_url TEXT,
  accent_color TEXT NOT NULL DEFAULT '#3451F5',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  student_id TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('owner', 'class_admin', 'student')),
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  avatar TEXT,
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level TEXT NOT NULL DEFAULT 'Cadet' CHECK (level IN ('Cadet', 'Pilot', 'Commander', 'Captain', 'Galaxy Master')),
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'banned')),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.class_admins (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, class_id)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'mathematics', -- preset key or hex pair
  "order" INTEGER NOT NULL DEFAULT 0,
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL DEFAULT 'pdf' CHECK (type IN ('pdf', 'image', 'link')),
  url TEXT NOT NULL, -- storage object path or external URL
  tags TEXT[] NOT NULL DEFAULT '{}',
  chapter TEXT,
  year INTEGER,
  difficulty TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')),
  deadline TIMESTAMPTZ,
  points INTEGER NOT NULL DEFAULT 10 CHECK (points >= 0),
  visibility TEXT NOT NULL DEFAULT 'visible' CHECK (visibility IN ('visible', 'hidden', 'scheduled', 'archived')),
  scheduled_at TIMESTAMPTZ,
  disable_download BOOLEAN NOT NULL DEFAULT false,
  "order" INTEGER NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.progress (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'opened', 'completed')),
  last_page INTEGER NOT NULL DEFAULT 1 CHECK (last_page >= 1),
  time_spent INTEGER NOT NULL DEFAULT 0 CHECK (time_spent >= 0), -- seconds
  completed_at TIMESTAMPTZ,
  xp_awarded INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  bookmarked BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, file_id)
);

CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  upload_url TEXT NOT NULL,
  marks INTEGER,
  max_marks INTEGER DEFAULT 100,
  feedback TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'checked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL CHECK (scope IN ('school', 'class')),
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  attachment_url TEXT,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
  pinned BOOLEAN NOT NULL DEFAULT false,
  scheduled_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT announcements_scope_class_check CHECK (
    (scope = 'school' AND class_id IS NULL) OR
    (scope = 'class' AND class_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.announcement_reads (
  announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.announcement_reactions (
  announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id, reaction)
);

CREATE TABLE IF NOT EXISTS public.daily_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE, -- NULL = school-wide
  type TEXT NOT NULL DEFAULT 'complete_files' CHECK (type IN ('complete_files', 'complete_assignments', 'earn_xp')),
  target INTEGER NOT NULL DEFAULT 2 CHECK (target >= 1),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  rule TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'award'
);

CREATE TABLE IF NOT EXISTS public.user_badges (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  time TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_users_class_id ON public.users(class_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status);
CREATE INDEX IF NOT EXISTS idx_subjects_class_id ON public.subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_categories_subject_id ON public.categories(subject_id);
CREATE INDEX IF NOT EXISTS idx_files_category_id ON public.files(category_id);
CREATE INDEX IF NOT EXISTS idx_files_deleted_at ON public.files(deleted_at);
CREATE INDEX IF NOT EXISTS idx_progress_file_id ON public.progress(file_id);
CREATE INDEX IF NOT EXISTS idx_announcements_class_id ON public.announcements(class_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_time ON public.audit_log(time DESC);

-- ============================================================================
-- 3. SECURITY DEFINER HELPER FUNCTIONS (prevent RLS recursion)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'owner' AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_class_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT class_id FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_class_admin(target_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_owner() OR EXISTS (
    SELECT 1
    FROM public.class_admins ca
    JOIN public.users u ON u.id = ca.user_id
    WHERE ca.user_id = auth.uid()
      AND ca.class_id = target_class_id
      AND u.role = 'class_admin'
      AND u.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_subject_class_id(target_subject_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT class_id FROM public.subjects WHERE id = target_subject_id;
$$;

CREATE OR REPLACE FUNCTION public.get_category_class_id(target_category_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.class_id
  FROM public.categories c
  JOIN public.subjects s ON s.id = c.subject_id
  WHERE c.id = target_category_id;
$$;

-- Look up class by code during signup (returns minimal info only)
CREATE OR REPLACE FUNCTION public.lookup_class_by_code(invite_code TEXT)
RETURNS TABLE (id UUID, name TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name
  FROM public.classes c
  WHERE upper(trim(c.code)) = upper(trim(invite_code))
  LIMIT 1;
$$;

-- ============================================================================
-- 4. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================

ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS POLICIES
-- ============================================================================

-- school_settings
CREATE POLICY "Anyone authenticated can read school settings"
  ON public.school_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owner can update school settings"
  ON public.school_settings FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- classes
CREATE POLICY "Active members read own class, owner reads all"
  ON public.classes FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR (public.is_active_member() AND id = public.current_user_class_id())
    OR public.is_class_admin(id)
  );

CREATE POLICY "Owner manages classes"
  ON public.classes FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- users (Privacy: classmates cannot read each other's email or student_id)
CREATE POLICY "Users read self, or admins/owner read managed students"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_owner()
    OR (class_id IS NOT NULL AND public.is_class_admin(class_id))
  );

CREATE POLICY "Users can insert own profile as pending student"
  ON public.users FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND role = 'student'
    AND status = 'pending'
    AND xp = 0
    AND streak = 0
  );

CREATE POLICY "Users update own profile (non-privileged fields)"
  ON public.users FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT role FROM public.users WHERE id = auth.uid())
    AND status = (SELECT status FROM public.users WHERE id = auth.uid())
    AND xp = (SELECT xp FROM public.users WHERE id = auth.uid())
    AND class_id IS NOT DISTINCT FROM (SELECT class_id FROM public.users WHERE id = auth.uid())
    AND streak = (SELECT streak FROM public.users WHERE id = auth.uid())
    AND level = (SELECT level FROM public.users WHERE id = auth.uid())
    AND student_id IS NOT DISTINCT FROM (SELECT student_id FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "Owner manages all users"
  ON public.users FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "Class admin can approve pending students in their class"
  ON public.users FOR UPDATE
  TO authenticated
  USING (
    class_id IS NOT NULL
    AND public.is_class_admin(class_id)
    AND role = 'student'
  )
  WITH CHECK (
    class_id IS NOT NULL
    AND public.is_class_admin(class_id)
    AND role = 'student'
  );

-- class_admins
CREATE POLICY "Active members view class admins of their class, owner views all"
  ON public.class_admins FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR (public.is_active_member() AND class_id = public.current_user_class_id())
    OR user_id = auth.uid()
  );

CREATE POLICY "Owner manages class admins"
  ON public.class_admins FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- subjects
CREATE POLICY "Students see non-hidden subjects in their class; admins/owner see all"
  ON public.subjects FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR public.is_class_admin(class_id)
    OR (public.is_active_member() AND class_id = public.current_user_class_id() AND hidden = false)
  );

CREATE POLICY "Class admin and owner manage subjects"
  ON public.subjects FOR ALL
  TO authenticated
  USING (public.is_class_admin(class_id))
  WITH CHECK (public.is_class_admin(class_id));

-- categories
CREATE POLICY "Active members view categories in their class"
  ON public.categories FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR public.is_class_admin(public.get_subject_class_id(subject_id))
    OR (
      public.is_active_member()
      AND public.get_subject_class_id(subject_id) = public.current_user_class_id()
    )
  );

CREATE POLICY "Class admin and owner manage categories"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_class_admin(public.get_subject_class_id(subject_id)))
  WITH CHECK (public.is_class_admin(public.get_subject_class_id(subject_id)));

-- files
CREATE POLICY "Students see visible non-deleted files in their class; admins/owner see all"
  ON public.files FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR public.is_class_admin(public.get_category_class_id(category_id))
    OR (
      public.is_active_member()
      AND public.get_category_class_id(category_id) = public.current_user_class_id()
      AND deleted_at IS NULL
      AND (
        visibility = 'visible'
        OR (visibility = 'scheduled' AND scheduled_at <= now())
      )
    )
  );

CREATE POLICY "Class admin and owner manage files"
  ON public.files FOR ALL
  TO authenticated
  USING (public.is_class_admin(public.get_category_class_id(category_id)))
  WITH CHECK (public.is_class_admin(public.get_category_class_id(category_id)));

-- progress
CREATE POLICY "Users manage own progress; admins and owner read class progress"
  ON public.progress FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_owner()
    OR EXISTS (
      SELECT 1 FROM public.files f
      WHERE f.id = progress.file_id
        AND public.is_class_admin(public.get_category_class_id(f.category_id))
    )
  );

CREATE POLICY "Active members insert own progress"
  ON public.progress FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_active_member()
    AND xp_awarded = 0
  );

CREATE POLICY "Active members update own progress"
  ON public.progress FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_active_member())
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_active_member()
    AND xp_awarded = COALESCE(
      (SELECT p.xp_awarded FROM public.progress p WHERE p.user_id = auth.uid() AND p.file_id = progress.file_id),
      0
    )
  );

-- submissions
CREATE POLICY "Users read own submissions; admins/owner read class submissions"
  ON public.submissions FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_owner()
    OR EXISTS (
      SELECT 1 FROM public.files f
      WHERE f.id = submissions.file_id
        AND public.is_class_admin(public.get_category_class_id(f.category_id))
    )
  );

CREATE POLICY "Active students insert own submissions"
  ON public.submissions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_member());

CREATE POLICY "Class admin and owner grade submissions"
  ON public.submissions FOR UPDATE
  TO authenticated
  USING (
    public.is_owner()
    OR EXISTS (
      SELECT 1 FROM public.files f
      WHERE f.id = submissions.file_id
        AND public.is_class_admin(public.get_category_class_id(f.category_id))
    )
  );

-- announcements
CREATE POLICY "Active members read school or own class announcements"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR (class_id IS NOT NULL AND public.is_class_admin(class_id))
    OR (
      public.is_active_member()
      AND (scope = 'school' OR class_id = public.current_user_class_id())
      AND (scheduled_at IS NULL OR scheduled_at <= now())
      AND (expires_at IS NULL OR expires_at > now())
    )
  );

CREATE POLICY "Owner manages school announcements; class admin manages own class announcements"
  ON public.announcements FOR ALL
  TO authenticated
  USING (
    public.is_owner()
    OR (scope = 'class' AND class_id IS NOT NULL AND public.is_class_admin(class_id))
  )
  WITH CHECK (
    public.is_owner()
    OR (scope = 'class' AND class_id IS NOT NULL AND public.is_class_admin(class_id))
  );

-- announcement_reads & reactions
CREATE POLICY "Users manage own announcement reads"
  ON public.announcement_reads FOR ALL
  TO authenticated
  USING (user_id = auth.uid() OR public.is_owner())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Active members read and toggle own announcement reactions"
  ON public.announcement_reactions FOR SELECT
  TO authenticated
  USING (public.is_active_member());

CREATE POLICY "Users insert/delete own reactions"
  ON public.announcement_reactions FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_member());

CREATE POLICY "Users delete own reactions"
  ON public.announcement_reactions FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- daily_goals
CREATE POLICY "Active members read school or class daily goals"
  ON public.daily_goals FOR SELECT
  TO authenticated
  USING (
    public.is_owner()
    OR (
      public.is_active_member()
      AND (class_id IS NULL OR class_id = public.current_user_class_id())
    )
  );

CREATE POLICY "Owner and class admin manage daily goals"
  ON public.daily_goals FOR ALL
  TO authenticated
  USING (
    public.is_owner()
    OR (class_id IS NOT NULL AND public.is_class_admin(class_id))
  )
  WITH CHECK (
    public.is_owner()
    OR (class_id IS NOT NULL AND public.is_class_admin(class_id))
  );

-- badges & user_badges
CREATE POLICY "Authenticated read badges"
  ON public.badges FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owner manages badges"
  ON public.badges FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

CREATE POLICY "Active members read user badges"
  ON public.user_badges FOR SELECT
  TO authenticated
  USING (public.is_active_member());

CREATE POLICY "Owner manages user badges"
  ON public.user_badges FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- notifications
CREATE POLICY "Users read and update own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins and owner create notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_owner()
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = notifications.user_id
        AND u.class_id IS NOT NULL
        AND public.is_class_admin(u.class_id)
    )
  );

-- audit_log
CREATE POLICY "Owner reads audit log"
  ON public.audit_log FOR SELECT
  TO authenticated
  USING (public.is_owner());

CREATE POLICY "Admins and owner append audit log"
  ON public.audit_log FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      public.is_owner()
      OR EXISTS (SELECT 1 FROM public.class_admins WHERE user_id = auth.uid())
    )
  );

-- content_reports
CREATE POLICY "Active members report content; admins/owner view reports"
  ON public.content_reports FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_owner()
    OR EXISTS (
      SELECT 1 FROM public.files f
      WHERE f.id = content_reports.file_id
        AND public.is_class_admin(public.get_category_class_id(f.category_id))
    )
  );

CREATE POLICY "Active members create reports"
  ON public.content_reports FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_active_member());

-- ============================================================================
-- 6. PRIVATE STORAGE BUCKET & RLS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('school-files', 'school-files', false)
ON CONFLICT (id) DO NOTHING;

-- Folder convention inside `school-files`: `{class_id}/{subject_id}/{filename}`
CREATE POLICY "Active members read files in their class bucket folder"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'school-files'
    AND (
      public.is_owner()
      OR (
        public.is_active_member()
        AND (storage.foldername(name))[1] = public.current_user_class_id()::text
      )
    )
  );

CREATE POLICY "Class admins and owner upload files to class folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'school-files'
    AND (
      public.is_owner()
      OR public.is_class_admin(((storage.foldername(name))[1])::uuid)
    )
  );

CREATE POLICY "Class admins and owner delete files in class folder"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'school-files'
    AND (
      public.is_owner()
      OR public.is_class_admin(((storage.foldername(name))[1])::uuid)
    )
  );


-- ============================================================================
-- 7. PHASE 2 SECURITY DEFINER FUNCTIONS (XP & PRIVACY-SAFE LEADERBOARD)
-- ============================================================================

-- Award XP only through a SECURITY DEFINER database function, never from the client.
CREATE OR REPLACE FUNCTION public.complete_file(target_file_id UUID)
RETURNS TABLE (xp_awarded INTEGER, new_total_xp INTEGER, new_level TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_user public.users%ROWTYPE;
  v_file public.files%ROWTYPE;
  v_file_class_id UUID;
  v_existing_xp INTEGER;
  v_points INTEGER;
  v_total_xp INTEGER;
  v_level TEXT;
  v_streak INTEGER;
  v_last_date DATE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_user FROM public.users WHERE id = v_user_id;
  IF NOT FOUND OR v_user.status <> 'active' THEN
    RAISE EXCEPTION 'User is not an active school member';
  END IF;

  SELECT * INTO v_file FROM public.files WHERE id = target_file_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'File not found';
  END IF;

  v_file_class_id := public.get_category_class_id(v_file.category_id);
  IF v_user.role <> 'owner' AND v_file_class_id <> v_user.class_id THEN
    RAISE EXCEPTION 'Access denied to file outside your class';
  END IF;

  -- Anti-cheat: check if XP was already awarded for this file
  SELECT p.xp_awarded INTO v_existing_xp
  FROM public.progress p
  WHERE p.user_id = v_user_id AND p.file_id = target_file_id;

  IF COALESCE(v_existing_xp, 0) > 0 THEN
    RETURN QUERY SELECT 0, v_user.xp, v_user.level;
    RETURN;
  END IF;

  -- Base points + early/streak adjustment
  v_points := v_file.points;
  IF v_file.deadline IS NOT NULL THEN
    IF now() <= v_file.deadline THEN
      v_points := v_points + 5; -- Early/on-time bonus
    ELSE
      v_points := GREATEST(5, floor(v_points * 0.5)::INTEGER); -- Reduced if late
    END IF;
  END IF;

  IF v_user.streak >= 3 THEN
    v_points := v_points + LEAST(15, v_user.streak);
  END IF;

  INSERT INTO public.progress (user_id, file_id, status, completed_at, xp_awarded, updated_at)
  VALUES (v_user_id, target_file_id, 'completed', now(), v_points, now())
  ON CONFLICT (user_id, file_id) DO UPDATE
  SET status = 'completed',
      completed_at = COALESCE(public.progress.completed_at, now()),
      xp_awarded = v_points,
      updated_at = now();

  v_total_xp := v_user.xp + v_points;
  v_level := CASE
    WHEN v_total_xp >= 2000 THEN 'Galaxy Master'
    WHEN v_total_xp >= 1200 THEN 'Captain'
    WHEN v_total_xp >= 700 THEN 'Commander'
    WHEN v_total_xp >= 300 THEN 'Pilot'
    ELSE 'Cadet'
  END;

  -- Update streak based on last_active_at date
  v_last_date := (v_user.last_active_at AT TIME ZONE 'UTC')::DATE;
  IF v_user.streak = 0 OR v_last_date < (CURRENT_DATE - 1) THEN
    v_streak := 1;
  ELSIF v_last_date = (CURRENT_DATE - 1) THEN
    v_streak := v_user.streak + 1;
  ELSE
    v_streak := v_user.streak;
  END IF;

  UPDATE public.users
  SET xp = v_total_xp,
      level = v_level,
      streak = v_streak,
      last_active_at = now()
  WHERE id = v_user_id;

  RETURN QUERY SELECT v_points, v_total_xp, v_level;
END;
$$;

-- Privacy-safe leaderboard RPC: never exposes email or student_id to classmates
CREATE OR REPLACE FUNCTION public.get_leaderboard(
  scope_filter TEXT DEFAULT 'class',
  timeframe_filter TEXT DEFAULT 'all_time'
)
RETURNS TABLE (
  user_id UUID,
  name TEXT,
  avatar TEXT,
  class_id UUID,
  xp INTEGER,
  level TEXT,
  streak INTEGER,
  is_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (
    SELECT id, class_id, status FROM public.users WHERE id = auth.uid()
  ),
  scoped_users AS (
    SELECT u.id, u.name, u.avatar, u.class_id, u.xp, u.level, u.streak
    FROM public.users u, me
    WHERE me.status = 'active'
      AND u.status = 'active'
      AND (scope_filter = 'school' OR u.class_id = me.class_id)
  ),
  timeframe_xp AS (
    SELECT
      p.user_id,
      COALESCE(SUM(p.xp_awarded), 0)::INTEGER AS period_xp
    FROM public.progress p
    WHERE p.completed_at IS NOT NULL
      AND (
        timeframe_filter = 'all_time'
        OR (timeframe_filter = 'week' AND p.completed_at >= now() - INTERVAL '7 days')
        OR (timeframe_filter = 'month' AND p.completed_at >= now() - INTERVAL '30 days')
      )
    GROUP BY p.user_id
  )
  SELECT
    su.id AS user_id,
    su.name,
    su.avatar,
    su.class_id,
    CASE
      WHEN timeframe_filter = 'all_time' THEN su.xp
      ELSE COALESCE(tx.period_xp, 0)
    END AS xp,
    su.level,
    su.streak,
    (su.id = auth.uid()) AS is_me
  FROM scoped_users su
  LEFT JOIN timeframe_xp tx ON tx.user_id = su.id
  ORDER BY xp DESC, su.streak DESC, su.name ASC;
$$;


-- ============================================================================
-- 8. FUNCTION EXECUTE PERMISSIONS (REVOKE FROM ANON EXCEPT lookup_class_by_code)
-- ============================================================================

REVOKE EXECUTE ON FUNCTION public.is_active_member() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_owner() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_user_class_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_class_admin(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_subject_class_id(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_category_class_id(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.complete_file(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_active_member() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_class_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_class_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_subject_class_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_category_class_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_file(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.lookup_class_by_code(TEXT) TO anon, authenticated;
