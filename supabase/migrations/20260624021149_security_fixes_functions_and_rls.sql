-- ============================================================
-- 1. Add minimal anon-accessible RLS policies for signup flow
-- ============================================================
DROP POLICY IF EXISTS "anon_select_companies_signup" ON companies;
CREATE POLICY "anon_select_companies_signup" ON companies
  FOR SELECT TO anon
  USING (true);

DROP POLICY IF EXISTS "anon_select_locations_signup" ON locations;
CREATE POLICY "anon_select_locations_signup" ON locations
  FOR SELECT TO anon
  USING (company_id IS NOT NULL);

-- ============================================================
-- 2. Switch signup-facing functions to SECURITY INVOKER
-- ============================================================

CREATE OR REPLACE FUNCTION public.list_companies_for_signup()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
SECURITY INVOKER
STABLE
SET search_path = public, pg_catalog
AS $$
  SELECT c.id, c.name FROM public.companies c ORDER BY c.name;
$$;

REVOKE EXECUTE ON FUNCTION public.list_companies_for_signup() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_companies_for_signup() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_locations_for_signup(p_company_id uuid)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
SECURITY INVOKER
STABLE
SET search_path = public, pg_catalog
AS $$
  SELECT l.id, l.name FROM public.locations l
  WHERE l.company_id = p_company_id ORDER BY l.name;
$$;

REVOKE EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) TO anon, authenticated;

-- ============================================================
-- 3. Switch find_company_by_code to SECURITY INVOKER
-- ============================================================

CREATE OR REPLACE FUNCTION public.find_company_by_code(p_code text)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT c.id, c.name FROM public.companies c WHERE c.code = upper(trim(p_code));
$$;

REVOKE EXECUTE ON FUNCTION public.find_company_by_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_company_by_code(text) TO authenticated;

-- ============================================================
-- 4. Revoke direct execution of trigger-only functions
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.notify_low_inventory() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_inventory_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_inventory_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_admin_limit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
