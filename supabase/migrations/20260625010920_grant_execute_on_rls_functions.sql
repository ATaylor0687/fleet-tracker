-- Grant EXECUTE on all RLS helper functions to the roles that invoke them
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION user_company_id() TO authenticated;
GRANT EXECUTE ON FUNCTION user_assigned_location(uuid) TO authenticated, anon;

-- Also grant execute on any signup helper functions to anon
GRANT EXECUTE ON FUNCTION find_company_by_code(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION list_companies_for_signup() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION list_locations_for_signup(uuid) TO anon, authenticated;
