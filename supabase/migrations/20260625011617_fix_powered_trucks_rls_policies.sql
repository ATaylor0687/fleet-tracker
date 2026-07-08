-- Drop and rewrite powered_trucks and truck_inspections policies to include admin bypass

-- powered_trucks
DROP POLICY IF EXISTS "select_own_powered_trucks" ON powered_trucks;
DROP POLICY IF EXISTS "insert_powered_trucks" ON powered_trucks;
DROP POLICY IF EXISTS "update_powered_trucks" ON powered_trucks;
DROP POLICY IF EXISTS "delete_powered_trucks" ON powered_trucks;

CREATE POLICY "select_powered_trucks" ON powered_trucks
  FOR SELECT TO authenticated
  USING (
    is_admin() OR
    location_id IN (
      SELECT l.id FROM locations l
      WHERE l.company_id = user_company_id()
      UNION
      SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
    )
  );

CREATE POLICY "insert_powered_trucks" ON powered_trucks
  FOR INSERT TO authenticated
  WITH CHECK (
    is_admin() OR
    location_id IN (
      SELECT l.id FROM locations l
      WHERE l.company_id = user_company_id()
      UNION
      SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
    )
  );

CREATE POLICY "update_powered_trucks" ON powered_trucks
  FOR UPDATE TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());

CREATE POLICY "delete_powered_trucks" ON powered_trucks
  FOR DELETE TO authenticated
  USING (is_admin());

-- truck_inspections
DROP POLICY IF EXISTS "select_truck_inspections" ON truck_inspections;
DROP POLICY IF EXISTS "insert_truck_inspections" ON truck_inspections;

CREATE POLICY "select_truck_inspections" ON truck_inspections
  FOR SELECT TO authenticated
  USING (
    is_admin() OR
    truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l WHERE l.company_id = user_company_id()
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "insert_truck_inspections" ON truck_inspections
  FOR INSERT TO authenticated
  WITH CHECK (
    is_admin() OR
    truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l WHERE l.company_id = user_company_id()
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );
