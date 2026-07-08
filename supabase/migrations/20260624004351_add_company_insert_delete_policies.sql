DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'admin_insert_company' AND tablename = 'companies') THEN
    CREATE POLICY "admin_insert_company" ON companies FOR INSERT
      TO authenticated
      WITH CHECK (is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'admin_delete_company' AND tablename = 'companies') THEN
    CREATE POLICY "admin_delete_company" ON companies FOR DELETE
      TO authenticated
      USING (is_admin());
  END IF;
END $$;
