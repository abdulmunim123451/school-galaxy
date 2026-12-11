-- ============================================================================
-- Migration: 20261211000001_production_hardening.sql
-- Safe, idempotent migration for existing School Galaxy Supabase databases.
-- Preserves all existing data. Never drops tables.
-- ============================================================================

-- 1. Invite code rotation & active toggle on classes
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS code_active BOOLEAN NOT NULL DEFAULT true;

-- 2. File size & mime type metadata on files and submissions
ALTER TABLE public.files
  ADD COLUMN IF NOT EXISTS file_size BIGINT,
  ADD COLUMN IF NOT EXISTS mime_type TEXT;

ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS file_name TEXT,
  ADD COLUMN IF NOT EXISTS file_size BIGINT;

-- 3. Harden class_admins approval policy so class_admin cannot modify xp/level/role
DROP POLICY IF EXISTS "Class admin can approve pending students in their class" ON public.users;
CREATE POLICY "Class admin can approve or ban students in their class"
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
    AND xp = (SELECT u.xp FROM public.users u WHERE u.id = users.id)
    AND level = (SELECT u.level FROM public.users u WHERE u.id = users.id)
  );

-- 4. Update lookup_class_by_code to require code_active = true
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
    AND c.code_active = true
  LIMIT 1;
$$;

-- 5. Secure signup profile registration RPC (validates class code server-side)
CREATE OR REPLACE FUNCTION public.register_student_profile(
  p_name TEXT,
  p_email TEXT,
  p_student_id TEXT DEFAULT NULL,
  p_class_code TEXT DEFAULT ''
)
RETURNS TABLE (user_id UUID, class_id UUID, status TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_class_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT c.id INTO v_class_id
  FROM public.classes c
  WHERE upper(trim(c.code)) = upper(trim(p_class_code))
    AND c.code_active = true
  LIMIT 1;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or disabled class invite code';
  END IF;

  INSERT INTO public.users (id, name, email, student_id, role, class_id, xp, level, streak, status)
  VALUES (
    v_uid,
    trim(p_name),
    lower(trim(p_email)),
    NULLIF(trim(COALESCE(p_student_id, '')), ''),
    'student',
    v_class_id,
    0,
    'Cadet',
    0,
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN QUERY SELECT v_uid, v_class_id, 'pending'::TEXT;
END;
$$;

-- 6. Rotate or toggle class invite code (Owner or Class Admin for their class)
CREATE OR REPLACE FUNCTION public.rotate_class_code(
  p_class_id UUID,
  p_new_code TEXT DEFAULT NULL,
  p_active BOOLEAN DEFAULT true
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code TEXT;
BEGIN
  IF NOT public.is_class_admin(p_class_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_code := COALESCE(
    NULLIF(upper(trim(p_new_code)), ''),
    'SG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );

  UPDATE public.classes
  SET code = v_code, code_active = p_active
  WHERE id = p_class_id;

  INSERT INTO public.audit_log (user_id, action, target)
  VALUES (auth.uid(), 'Updated class invite code', v_code);

  RETURN v_code;
END;
$$;

-- 7. Owner-only XP adjustment RPC (validated server-side)
CREATE OR REPLACE FUNCTION public.owner_adjust_xp(
  p_target_user_id UUID,
  p_delta INTEGER
)
RETURNS TABLE (new_xp INTEGER, new_level TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_xp INTEGER;
  v_level TEXT;
  v_name TEXT;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the school owner can adjust XP';
  END IF;

  SELECT GREATEST(0, xp + p_delta), name INTO v_xp, v_name
  FROM public.users WHERE id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  v_level := CASE
    WHEN v_xp >= 2000 THEN 'Galaxy Master'
    WHEN v_xp >= 1200 THEN 'Captain'
    WHEN v_xp >= 700 THEN 'Commander'
    WHEN v_xp >= 300 THEN 'Pilot'
    ELSE 'Cadet'
  END;

  UPDATE public.users
  SET xp = v_xp, level = v_level
  WHERE id = p_target_user_id;

  INSERT INTO public.audit_log (user_id, action, target)
  VALUES (auth.uid(), 'Adjusted XP (' || p_delta || ')', COALESCE(v_name, p_target_user_id::text));

  RETURN QUERY SELECT v_xp, v_level;
END;
$$;

-- 8. Storage policies for student submissions folder: `submissions/{class_id}/{user_id}/{filename}`
DROP POLICY IF EXISTS "Students upload own submissions to class folder" ON storage.objects;
CREATE POLICY "Students upload own submissions to class folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'school-files'
    AND (storage.foldername(name))[1] = 'submissions'
    AND (storage.foldername(name))[2] = public.current_user_class_id()::text
    AND (storage.foldername(name))[3] = auth.uid()::text
    AND public.is_active_member()
  );

DROP POLICY IF EXISTS "Students read own submissions; admins/owner read class submissions" ON storage.objects;
CREATE POLICY "Students read own submissions; admins/owner read class submissions"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'school-files'
    AND (storage.foldername(name))[1] = 'submissions'
    AND (
      public.is_owner()
      OR (storage.foldername(name))[3] = auth.uid()::text
      OR public.is_class_admin(((storage.foldername(name))[2])::uuid)
    )
  );
