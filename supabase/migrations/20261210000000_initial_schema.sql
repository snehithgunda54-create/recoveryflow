-- RecoveryFlow Initial Database Schema (Final Security Hardened Revision)
-- Do not execute without review. Designed for Supabase PostgreSQL with Row Level Security (RLS).

-- ============================================================================
-- 0. PRIVATE SCHEMA FOR INTERNAL SECURITY HELPERS
-- ============================================================================

-- Non-exposed schema (not included in PostgREST db_schemas by default)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
-- USAGE is required so RLS policies evaluated under the authenticated role can invoke private helpers
GRANT USAGE ON SCHEMA private TO authenticated;

-- ============================================================================
-- 1. TABLES & CONSTRAINTS
-- ============================================================================

-- User profiles linked 1:1 to Supabase Auth users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text CHECK (full_name IS NULL OR char_length(trim(full_name)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Lost and found item reports submitted by authenticated users
CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_name text NOT NULL CHECK (char_length(trim(item_name)) > 0),
  category text NOT NULL CHECK (char_length(trim(category)) > 0),
  description text NOT NULL CHECK (char_length(trim(description)) > 0),
  image_url text,
  location text NOT NULL CHECK (char_length(trim(location)) > 0),
  report_date date NOT NULL DEFAULT CURRENT_DATE,
  item_type text NOT NULL CHECK (item_type IN ('lost', 'found')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'claimed', 'recovered')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Ownership claims containing private verification answers
CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_answers jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT claims_unique_item_claimant UNIQUE (item_id, claimant_id),
  CONSTRAINT claims_non_empty_verification_answers CHECK (
    (jsonb_typeof(verification_answers) = 'object' AND verification_answers <> '{}'::jsonb)
    OR (jsonb_typeof(verification_answers) = 'array' AND jsonb_array_length(verification_answers) > 0)
    OR (jsonb_typeof(verification_answers) = 'string' AND char_length(trim(verification_answers #>> '{}')) > 0)
  )
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_items_user_id
  ON public.items (user_id);

CREATE INDEX IF NOT EXISTS idx_items_type_status_created_at
  ON public.items (item_type, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_category
  ON public.items (category);

CREATE INDEX IF NOT EXISTS idx_claims_item_id
  ON public.claims (item_id);

CREATE INDEX IF NOT EXISTS idx_claims_claimant_id
  ON public.claims (claimant_id);

CREATE INDEX IF NOT EXISTS idx_claims_item_status
  ON public.claims (item_id, status);

-- Enforce at most one approved claim per item at the database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_one_approved_per_item
  ON public.claims (item_id)
  WHERE status = 'approved';

-- ============================================================================
-- 3. LEAST-PRIVILEGE TABLE & COLUMN PERMISSIONS
-- ============================================================================

REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.items FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.claims FROM PUBLIC, anon, authenticated;

-- Profiles: users may read their profile, create with (id, full_name), and update only full_name
GRANT SELECT, INSERT (id, full_name), UPDATE (full_name)
  ON public.profiles TO authenticated;

-- Items: owners may read/create/delete their own rows and edit descriptive fields only;
-- status, id, user_id, and created_at cannot be modified directly via UPDATE
GRANT SELECT,
  INSERT (user_id, item_name, category, description, image_url, location, report_date, item_type),
  UPDATE (item_name, category, description, image_url, location, report_date, item_type),
  DELETE
  ON public.items TO authenticated;

-- Claims: claimants and item owners may read claims via RLS; claimants may insert or delete pending claims;
-- direct UPDATE is completely revoked so status changes only happen through review_claim()
GRANT SELECT,
  INSERT (item_id, claimant_id, verification_answers),
  DELETE
  ON public.claims TO authenticated;

-- ============================================================================
-- 4. CONTROLLED SECURITY DEFINER FUNCTIONS (EMPTY SEARCH_PATH)
-- ============================================================================

-- Internal RLS helper in non-exposed private schema: locks the target item row and checks
-- whether it belongs to another user and is still claimable, without exposing user_id
CREATE OR REPLACE FUNCTION private.is_item_claimable(p_item_id uuid, p_claimant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item public.items;
BEGIN
  IF p_item_id IS NULL
     OR p_claimant_id IS NULL
     OR auth.uid() IS NULL
     OR auth.uid() <> p_claimant_id THEN
    RETURN false;
  END IF;

  -- Lock item row before claim insertion to match review_claim() lock ordering (items -> claims)
  SELECT *
  INTO v_item
  FROM public.items
  WHERE public.items.id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF auth.uid() IS NULL OR auth.uid() <> p_claimant_id THEN
    RETURN false;
  END IF;

  IF v_item.user_id = auth.uid() THEN
    RETURN false;
  END IF;

  IF v_item.status IN ('open', 'matched') THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- Safe browse endpoint for authenticated users: exposes only open/matched items
-- with minimal MVP fields, omitting reporter user_id UUIDs and closed item history
CREATE OR REPLACE FUNCTION public.get_available_items()
RETURNS TABLE (
  id uuid,
  item_name text,
  category text,
  description text,
  image_url text,
  location text,
  report_date date,
  item_type text,
  status text,
  created_at timestamptz,
  is_owner boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.item_name,
    i.category,
    i.description,
    i.image_url,
    i.location,
    i.report_date,
    i.item_type,
    i.status,
    i.created_at,
    (i.user_id = auth.uid()) AS is_owner
  FROM public.items AS i
  WHERE i.status IN ('open', 'matched')
  ORDER BY i.created_at DESC;
END;
$$;

-- Controlled status toggle between 'open' and 'matched' for the item owner only
CREATE OR REPLACE FUNCTION public.set_item_match_status(p_item_id uuid, p_is_matched boolean DEFAULT true)
RETURNS public.items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item public.items;
  v_next_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Item ID is required';
  END IF;

  IF p_is_matched IS NULL THEN
    RAISE EXCEPTION 'Match status flag cannot be null';
  END IF;

  SELECT *
  INTO v_item
  FROM public.items
  WHERE public.items.id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found';
  END IF;

  IF v_item.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the item owner can update match status';
  END IF;

  IF p_is_matched THEN
    IF v_item.status <> 'open' THEN
      RAISE EXCEPTION 'Only open items can be marked as matched';
    END IF;
    v_next_status := 'matched';
  ELSE
    IF v_item.status <> 'matched' THEN
      RAISE EXCEPTION 'Only matched items can be returned to open status';
    END IF;
    v_next_status := 'open';
  END IF;

  UPDATE public.items
  SET status = v_next_status
  WHERE public.items.id = p_item_id
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

-- Atomic claim review: only the item owner can approve or reject a pending claim;
-- approving a claim atomically rejects competing pending claims and marks the item 'claimed'
CREATE OR REPLACE FUNCTION public.review_claim(p_claim_id uuid, p_decision text)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item_id uuid;
  v_item public.items;
  v_claim public.claims;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_claim_id IS NULL THEN
    RAISE EXCEPTION 'Claim ID is required';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected';
  END IF;

  SELECT c.item_id
  INTO v_item_id
  FROM public.claims AS c
  WHERE c.id = p_claim_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;

  -- Lock parent item before claim to maintain consistent lock ordering
  SELECT *
  INTO v_item
  FROM public.items
  WHERE public.items.id = v_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found';
  END IF;

  IF v_item.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the item owner can review claims';
  END IF;

  IF v_item.status NOT IN ('open', 'matched') THEN
    RAISE EXCEPTION 'Claims can only be reviewed while the item is open or matched';
  END IF;

  SELECT *
  INTO v_claim
  FROM public.claims
  WHERE public.claims.id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found';
  END IF;

  IF v_claim.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending claims can be reviewed';
  END IF;

  UPDATE public.claims
  SET status = p_decision
  WHERE public.claims.id = p_claim_id
  RETURNING * INTO v_claim;

  IF p_decision = 'approved' THEN
    UPDATE public.claims
    SET status = 'rejected'
    WHERE public.claims.item_id = v_item.id
      AND public.claims.id <> p_claim_id
      AND public.claims.status = 'pending';

    UPDATE public.items
    SET status = 'claimed'
    WHERE public.items.id = v_item.id;
  END IF;

  RETURN v_claim;
END;
$$;

-- Controlled transition from 'claimed' to 'recovered' for the item owner after an approved claim
CREATE OR REPLACE FUNCTION public.mark_item_recovered(p_item_id uuid)
RETURNS public.items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item public.items;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Item ID is required';
  END IF;

  SELECT *
  INTO v_item
  FROM public.items
  WHERE public.items.id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found';
  END IF;

  IF v_item.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the item owner can mark an item as recovered';
  END IF;

  IF v_item.status <> 'claimed' THEN
    RAISE EXCEPTION 'Only claimed items can be marked as recovered';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.claims
    WHERE public.claims.item_id = p_item_id
      AND public.claims.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'An approved claim is required before marking an item recovered';
  END IF;

  UPDATE public.items
  SET status = 'recovered'
  WHERE public.items.id = p_item_id
  RETURNING * INTO v_item;

  RETURN v_item;
END;
$$;

-- Lock down function execution strictly to authenticated users
REVOKE ALL ON FUNCTION private.is_item_claimable(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_available_items() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_item_match_status(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.review_claim(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_item_recovered(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.is_item_claimable(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_available_items() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_item_match_status(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_claim(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_item_recovered(uuid) TO authenticated;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- profiles policies: users can view, create, and update only their own profile
-- ----------------------------------------------------------------------------

CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can create their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- items policies: direct table access is restricted to the item owner;
-- browsing open/matched items happens safely via get_available_items()
-- ----------------------------------------------------------------------------

CREATE POLICY "Owners can view their own item reports"
  ON public.items
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own item reports"
  ON public.items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'open'
  );

CREATE POLICY "Users can update details of their own active reports"
  ON public.items
  FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    AND status IN ('open', 'matched')
  )
  WITH CHECK (
    auth.uid() = user_id
    AND status IN ('open', 'matched')
  );

CREATE POLICY "Users can delete only their own un-claimed open reports"
  ON public.items
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    AND status = 'open'
    AND NOT EXISTS (
      SELECT 1
      FROM public.claims
      WHERE claims.item_id = items.id
    )
  );

-- ----------------------------------------------------------------------------
-- claims policies: protect private verification_answers and preserve history;
-- status updates are handled exclusively by review_claim()
-- ----------------------------------------------------------------------------

CREATE POLICY "Claimant and item owner can view claims"
  ON public.claims
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = claimant_id
    OR EXISTS (
      SELECT 1
      FROM public.items
      WHERE items.id = claims.item_id
        AND items.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can submit claims on open items"
  ON public.claims
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = claimant_id
    AND status = 'pending'
    AND private.is_item_claimable(item_id, auth.uid())
  );

CREATE POLICY "Claimants can withdraw pending claims"
  ON public.claims
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = claimant_id
    AND status = 'pending'
  );
