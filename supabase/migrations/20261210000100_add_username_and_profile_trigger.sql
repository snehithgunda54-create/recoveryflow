-- RecoveryFlow Incremental Migration: Username Support & Auth Profile Trigger
-- Adds nullable, validated, case-insensitively unique usernames to public.profiles
-- and automatically creates profile rows on auth.users sign-up.

-- ============================================================================
-- 0. ENSURE PRIVATE SCHEMA EXISTS WITH LEAST-PRIVILEGE PERMISSIONS
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
-- USAGE allows RLS policies under authenticated to invoke private.is_item_claimable()
GRANT USAGE ON SCHEMA private TO authenticated;

-- ============================================================================
-- 1. ADD USERNAME COLUMN, CONSTRAINTS & INDEXES ON public.profiles
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'profiles_username_format'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_format
      CHECK (username IS NULL OR username ~ '^[A-Za-z0-9_.-]{3,30}$');
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_unique
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- ============================================================================
-- 2. UPDATE COLUMN PERMISSIONS WITHOUT WEAKENING EXISTING RLS POLICIES
-- ============================================================================

REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT,
  INSERT (id, full_name, username),
  UPDATE (full_name, username)
  ON public.profiles TO authenticated;

-- ============================================================================
-- 3. SECURE AUTH SIGN-UP TRIGGER (EMPTY SEARCH_PATH, NON-EXPOSED)
-- ============================================================================

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_username text;
BEGIN
  v_username := NULLIF(
    pg_catalog.btrim(NEW.raw_user_meta_data ->> 'username'),
    ''
  );

  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, v_username)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

-- ============================================================================
-- 4. SAFE BACKFILL FOR EXISTING AUTH USERS (PRESERVES EXISTING PROFILES)
-- ============================================================================

INSERT INTO public.profiles (id)
SELECT u.id
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;
