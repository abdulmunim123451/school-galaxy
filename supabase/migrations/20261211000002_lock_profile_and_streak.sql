-- ============================================================================
-- Migration: 20261211000002_lock_profile_and_streak.sql
-- 1. Updates complete_file to also maintain streak.
-- 2. Revokes EXECUTE on SECURITY DEFINER functions from anon (except lookup_class_by_code).
-- ============================================================================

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

  SELECT p.xp_awarded INTO v_existing_xp
  FROM public.progress p
  WHERE p.user_id = v_user_id AND p.file_id = target_file_id;

  IF COALESCE(v_existing_xp, 0) > 0 THEN
    RETURN QUERY SELECT 0, v_user.xp, v_user.level;
    RETURN;
  END IF;

  v_points := v_file.points;
  IF v_file.deadline IS NOT NULL THEN
    IF now() <= v_file.deadline THEN
      v_points := v_points + 5;
    ELSE
      v_points := GREATEST(5, floor(v_points * 0.5)::INTEGER);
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

REVOKE EXECUTE ON FUNCTION public.is_active_member() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_owner() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.current_user_class_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_class_admin(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_subject_class_id(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_category_class_id(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.complete_file(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.register_student_profile(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rotate_class_code(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.owner_adjust_xp(UUID, INTEGER) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_active_member() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_class_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_class_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_subject_class_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_category_class_id(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_file(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_student_profile(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_class_code(UUID, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_adjust_xp(UUID, INTEGER) TO authenticated;

GRANT EXECUTE ON FUNCTION public.lookup_class_by_code(TEXT) TO anon, authenticated;
