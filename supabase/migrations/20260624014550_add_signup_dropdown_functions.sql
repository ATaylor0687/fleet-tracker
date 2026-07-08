CREATE OR REPLACE FUNCTION public.list_companies_for_signup()
RETURNS TABLE(id uuid, name text)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog
AS $$
BEGIN
  RETURN QUERY SELECT c.id, c.name FROM public.companies c ORDER BY c.name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.list_companies_for_signup() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_companies_for_signup() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_locations_for_signup(p_company_id uuid)
RETURNS TABLE(id uuid, name text)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog
AS $$
BEGIN
  RETURN QUERY
    SELECT l.id, l.name FROM public.locations l
    WHERE l.company_id = p_company_id
    ORDER BY l.name;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) TO anon, authenticated;
