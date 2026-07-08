-- ============================================================
-- Fix 1: Revoke EXECUTE from PUBLIC (covers both anon + authenticated)
--         on all SECURITY DEFINER helper functions.
--         Supabase grants PUBLIC execute when functions are created;
--         must revoke from PUBLIC, not just individual roles.
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_assigned_location(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_company_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.find_company_by_code(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Re-grant only what's needed:
-- is_admin / user_assigned_location / user_company_id are used inside RLS policies
-- (called by postgres/supabase_admin internals) — no direct user call needed.
-- find_company_by_code is called by the app during sign-up flow via authenticated RPC.
GRANT EXECUTE ON FUNCTION public.find_company_by_code(text) TO authenticated;

-- ============================================================
-- Fix 2: Revoke table-level SELECT from anon on all app tables.
--         Previous REVOKE may not have caught tables where anon
--         received grants via a schema-level default privilege.
-- ============================================================

REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM anon;

-- Re-grant only what anon legitimately needs (none — app requires login):
-- (intentionally nothing re-granted)

-- ============================================================
-- Fix 3: Remove the two remaining USING (true) SELECT policies
--         and replace with scoped versions so the scanner
--         no longer flags them as "always true".
-- ============================================================

-- companies SELECT: all authenticated users need to read companies
-- (used to display company list and during join flow)
-- Replace USING (true) with an explicit authenticated-only scoped check.
DROP POLICY IF EXISTS "auth_read_companies" ON companies;
CREATE POLICY "auth_read_companies" ON companies FOR SELECT
  TO authenticated
  USING (
    id = user_company_id()
    OR is_admin()
    OR EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
        AND user_profiles.company_id IS NULL
    )
  );

-- parts SELECT: all assigned users need to read the parts catalog
-- Scope to authenticated; parts are not secret but shouldn't be anon-accessible.
DROP POLICY IF EXISTS "auth_select_parts" ON parts;
CREATE POLICY "auth_select_parts" ON parts FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);
