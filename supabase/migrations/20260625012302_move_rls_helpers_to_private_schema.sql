-- ================================================================
-- Move RLS helper functions out of public schema so PostgREST
-- does not expose them as callable RPC endpoints.
-- ================================================================

-- 1. Create private schema (not in PostgREST's db-schemas list)
CREATE SCHEMA IF NOT EXISTS private;

-- 2. Recreate the three functions in private schema
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.user_company_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT company_id FROM public.user_profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION private.user_assigned_location(loc_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN private.is_admin() OR EXISTS (
    SELECT 1 FROM public.user_location_assignments
    WHERE user_id = auth.uid() AND location_id = loc_id
  );
END;
$$;

-- 3. Grant schema access and execute permissions
GRANT USAGE ON SCHEMA private TO postgres, authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION private.is_admin()                    TO authenticated;
GRANT EXECUTE ON FUNCTION private.user_company_id()             TO authenticated;
GRANT EXECUTE ON FUNCTION private.user_assigned_location(uuid)  TO authenticated, anon;

-- 4. Drop old public functions CASCADE (auto-drops all dependent RLS policies)
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.user_company_id() CASCADE;
DROP FUNCTION IF EXISTS public.user_assigned_location(uuid) CASCADE;

-- 5. Recreate every policy that was dropped, now referencing private.*

-- companies
CREATE POLICY "admin_delete_company" ON companies
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "admin_insert_company" ON companies
  FOR INSERT TO authenticated WITH CHECK (private.is_admin());

CREATE POLICY "admin_update_company" ON companies
  FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

CREATE POLICY "auth_read_companies" ON companies
  FOR SELECT TO authenticated
  USING (
    (id = private.user_company_id())
    OR private.is_admin()
    OR (EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid() AND user_profiles.company_id IS NULL
    ))
  );

-- confined_space_worksheets
CREATE POLICY "insert_csw" ON confined_space_worksheets
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "select_csw" ON confined_space_worksheets
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "update_csw" ON confined_space_worksheets
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

-- equipment
CREATE POLICY "auth_delete_equipment" ON equipment
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "auth_insert_equipment" ON equipment
  FOR INSERT TO authenticated
  WITH CHECK (private.user_assigned_location(location_id));

CREATE POLICY "auth_select_equipment" ON equipment
  FOR SELECT TO authenticated
  USING (private.user_assigned_location(location_id));

CREATE POLICY "auth_update_equipment" ON equipment
  FOR UPDATE TO authenticated
  USING  (private.user_assigned_location(location_id))
  WITH CHECK (private.user_assigned_location(location_id));

-- equipment_parts
CREATE POLICY "auth_delete_equipment_parts" ON equipment_parts
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = equipment_parts.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_insert_equipment_parts" ON equipment_parts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = equipment_parts.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_select_equipment_parts" ON equipment_parts
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = equipment_parts.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_update_equipment_parts" ON equipment_parts
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = equipment_parts.equipment_id
      AND private.user_assigned_location(e.location_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = equipment_parts.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

-- inventory
CREATE POLICY "auth_delete_inventory" ON inventory
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "auth_insert_inventory" ON inventory
  FOR INSERT TO authenticated
  WITH CHECK (private.user_assigned_location(location_id));

CREATE POLICY "auth_select_inventory" ON inventory
  FOR SELECT TO authenticated
  USING (private.user_assigned_location(location_id));

CREATE POLICY "auth_update_inventory" ON inventory
  FOR UPDATE TO authenticated
  USING  (private.user_assigned_location(location_id))
  WITH CHECK (private.user_assigned_location(location_id));

-- inventory_logs
CREATE POLICY "auth_insert_inventory_logs" ON inventory_logs
  FOR INSERT TO authenticated
  WITH CHECK (private.user_assigned_location(location_id));

CREATE POLICY "auth_select_inventory_logs" ON inventory_logs
  FOR SELECT TO authenticated
  USING (private.user_assigned_location(location_id));

-- locations
CREATE POLICY "auth_delete_locations" ON locations
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "auth_insert_locations" ON locations
  FOR INSERT TO authenticated WITH CHECK (private.is_admin());

CREATE POLICY "auth_select_locations" ON locations
  FOR SELECT TO authenticated
  USING (private.user_assigned_location(id));

CREATE POLICY "auth_update_locations" ON locations
  FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- maintenance_log_parts
CREATE POLICY "auth_delete_maintenance_log_parts" ON maintenance_log_parts
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_insert_maintenance_log_parts" ON maintenance_log_parts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_select_maintenance_log_parts" ON maintenance_log_parts
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_update_maintenance_log_parts" ON maintenance_log_parts
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml
    JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id
      AND private.user_assigned_location(e.location_id)
  ));

-- maintenance_logs
CREATE POLICY "auth_delete_maintenance_logs" ON maintenance_logs
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "auth_insert_maintenance_logs" ON maintenance_logs
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = maintenance_logs.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_select_maintenance_logs" ON maintenance_logs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = maintenance_logs.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_update_maintenance_logs" ON maintenance_logs
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = maintenance_logs.equipment_id
      AND private.user_assigned_location(e.location_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM equipment e
    WHERE e.id = maintenance_logs.equipment_id
      AND private.user_assigned_location(e.location_id)
  ));

-- parts
CREATE POLICY "auth_delete_parts" ON parts
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "auth_insert_parts" ON parts
  FOR INSERT TO authenticated WITH CHECK (private.is_admin());

CREATE POLICY "auth_update_parts" ON parts
  FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- powered_trucks
CREATE POLICY "delete_powered_trucks" ON powered_trucks
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "insert_powered_trucks" ON powered_trucks
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_admin() OR location_id IN (
      SELECT l.id FROM locations l WHERE l.company_id = private.user_company_id()
      UNION
      SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
    )
  );

CREATE POLICY "select_powered_trucks" ON powered_trucks
  FOR SELECT TO authenticated
  USING (
    private.is_admin() OR location_id IN (
      SELECT l.id FROM locations l WHERE l.company_id = private.user_company_id()
      UNION
      SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
    )
  );

CREATE POLICY "update_powered_trucks" ON powered_trucks
  FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- truck_inspections
CREATE POLICY "insert_truck_inspections" ON truck_inspections
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_admin() OR truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l WHERE l.company_id = private.user_company_id()
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "select_truck_inspections" ON truck_inspections
  FOR SELECT TO authenticated
  USING (
    private.is_admin() OR truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l WHERE l.company_id = private.user_company_id()
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );

-- user_location_assignments
CREATE POLICY "ula_delete" ON user_location_assignments
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "ula_insert" ON user_location_assignments
  FOR INSERT TO authenticated WITH CHECK (private.is_admin());

CREATE POLICY "ula_select" ON user_location_assignments
  FOR SELECT TO authenticated
  USING ((auth.uid() = user_id) OR private.is_admin());

CREATE POLICY "ula_update" ON user_location_assignments
  FOR UPDATE TO authenticated
  USING (private.is_admin()) WITH CHECK (private.is_admin());

-- user_profiles
CREATE POLICY "admin_delete_profile" ON user_profiles
  FOR DELETE TO authenticated USING (private.is_admin());

CREATE POLICY "admin_insert_profile" ON user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.is_admin() OR (auth.uid() = id));

CREATE POLICY "users_read_own_profile" ON user_profiles
  FOR SELECT TO authenticated
  USING ((auth.uid() = id) OR private.is_admin());

CREATE POLICY "users_update_own_profile" ON user_profiles
  FOR UPDATE TO authenticated
  USING  ((auth.uid() = id) OR private.is_admin())
  WITH CHECK ((auth.uid() = id) OR private.is_admin());
