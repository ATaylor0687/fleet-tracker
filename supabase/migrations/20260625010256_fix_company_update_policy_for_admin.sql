-- Fix UPDATE policy: admins can update any company, not just their own
DROP POLICY IF EXISTS "admin_update_company" ON companies;

CREATE POLICY "admin_update_company" ON companies
  FOR UPDATE TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());
