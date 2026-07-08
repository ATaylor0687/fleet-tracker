-- ============================================================
-- 1. FIX FUNCTION SEARCH PATHS (prevent search_path injection)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.user_assigned_location(loc_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog
AS $$
BEGIN
  RETURN is_admin() OR EXISTS (
    SELECT 1 FROM user_location_assignments
    WHERE user_id = auth.uid() AND location_id = loc_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.user_company_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog
AS $$
  SELECT company_id FROM user_profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.find_company_by_code(p_code text)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT id, name FROM companies WHERE code = upper(trim(p_code));
$$;

CREATE OR REPLACE FUNCTION public.check_admin_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
DECLARE
  admin_count integer;
BEGIN
  IF NEW.role = 'admin' AND NEW.company_id IS NOT NULL AND
     (OLD IS NULL OR OLD.role != 'admin') THEN
    SELECT COUNT(*) INTO admin_count
    FROM user_profiles
    WHERE company_id = NEW.company_id AND role = 'admin' AND id != NEW.id;
    IF admin_count >= 5 THEN
      RAISE EXCEPTION 'Maximum of 5 admins allowed per company';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_company_id uuid;
  v_action text;
  v_role text := 'user';
BEGIN
  v_action := NEW.raw_user_meta_data->>'action';

  IF v_action = 'create_company' THEN
    INSERT INTO public.companies (name)
    VALUES (NEW.raw_user_meta_data->>'company_name')
    RETURNING id INTO v_company_id;
    v_role := 'admin';
  ELSIF v_action = 'join_company' THEN
    v_company_id := (NEW.raw_user_meta_data->>'company_id')::uuid;
  END IF;

  INSERT INTO public.user_profiles (id, email, role, company_id, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    v_role,
    v_company_id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
      split_part(NEW.email, '@', 1)
    )
  )
  ON CONFLICT (id) DO UPDATE
    SET company_id   = EXCLUDED.company_id,
        display_name = EXCLUDED.display_name,
        role         = EXCLUDED.role;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_inventory_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF NEW.quantity_available IS DISTINCT FROM OLD.quantity_available THEN
    INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
    VALUES (NEW.location_id, NEW.part_id, OLD.quantity_available, NEW.quantity_available,
            NEW.quantity_available - OLD.quantity_available);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_inventory_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
  VALUES (NEW.location_id, NEW.part_id, 0, NEW.quantity_available, NEW.quantity_available);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_low_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_location_name text;
  v_part_name text;
  v_notification_email text;
  v_payload jsonb;
BEGIN
  IF NEW.quantity_available <= NEW.reorder_point THEN
    SELECT name INTO v_location_name FROM locations WHERE id = NEW.location_id;
    SELECT name INTO v_part_name FROM parts WHERE id = NEW.part_id;
    SELECT notification_email INTO v_notification_email FROM locations WHERE id = NEW.location_id;

    IF v_notification_email IS NOT NULL THEN
      v_payload := jsonb_build_object(
        'location_id', NEW.location_id,
        'location_name', v_location_name,
        'part_id', NEW.part_id,
        'part_name', v_part_name,
        'quantity_available', NEW.quantity_available,
        'reorder_point', NEW.reorder_point,
        'notification_email', v_notification_email
      );
      PERFORM net.http_post(
        url := 'https://ghzxfowoebyxjqmcxlux.supabase.co/functions/v1/notify-low-inventory',
        body := v_payload
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- 2. REVOKE anon EXECUTE on SECURITY DEFINER functions
--    (only authenticated users and internal triggers need these)
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.user_assigned_location(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.user_company_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.find_company_by_code(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;

-- ============================================================
-- 3. REVOKE anon SELECT on all application tables
--    All reads must go through authenticated + RLS
-- ============================================================

REVOKE SELECT ON TABLE public.locations FROM anon;
REVOKE SELECT ON TABLE public.equipment FROM anon;
REVOKE SELECT ON TABLE public.parts FROM anon;
REVOKE SELECT ON TABLE public.equipment_parts FROM anon;
REVOKE SELECT ON TABLE public.inventory FROM anon;
REVOKE SELECT ON TABLE public.inventory_logs FROM anon;
REVOKE SELECT ON TABLE public.maintenance_logs FROM anon;
REVOKE SELECT ON TABLE public.maintenance_log_parts FROM anon;
REVOKE SELECT ON TABLE public.confined_space_worksheets FROM anon;
REVOKE SELECT ON TABLE public.companies FROM anon;
REVOKE SELECT ON TABLE public.user_location_assignments FROM anon;
REVOKE SELECT ON TABLE public.user_profiles FROM anon;

-- ============================================================
-- 4. DROP "always true" policies on tables that the migration
--    20260612173742 already superseded with proper policies,
--    but never explicitly dropped the original wide-open ones
-- ============================================================

-- equipment (old policies from first migration)
DROP POLICY IF EXISTS "Public select equipment" ON equipment;
DROP POLICY IF EXISTS "Public insert equipment" ON equipment;
DROP POLICY IF EXISTS "Public update equipment" ON equipment;
DROP POLICY IF EXISTS "Public delete equipment" ON equipment;
DROP POLICY IF EXISTS "public_select_equipment" ON equipment;
DROP POLICY IF EXISTS "public_insert_equipment" ON equipment;
DROP POLICY IF EXISTS "public_update_equipment" ON equipment;
DROP POLICY IF EXISTS "public_delete_equipment" ON equipment;

-- equipment_parts
DROP POLICY IF EXISTS "Public select equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "Public insert equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "Public update equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "Public delete equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "public_select_equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "public_insert_equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "public_update_equipment_parts" ON equipment_parts;
DROP POLICY IF EXISTS "public_delete_equipment_parts" ON equipment_parts;

-- inventory
DROP POLICY IF EXISTS "Public select inventory" ON inventory;
DROP POLICY IF EXISTS "Public insert inventory" ON inventory;
DROP POLICY IF EXISTS "Public update inventory" ON inventory;
DROP POLICY IF EXISTS "Public delete inventory" ON inventory;
DROP POLICY IF EXISTS "public_select_inventory" ON inventory;
DROP POLICY IF EXISTS "public_insert_inventory" ON inventory;
DROP POLICY IF EXISTS "public_update_inventory" ON inventory;
DROP POLICY IF EXISTS "public_delete_inventory" ON inventory;
DROP POLICY IF EXISTS "public_read_inventory" ON inventory;
DROP POLICY IF EXISTS "admin_write_inventory" ON inventory;

-- inventory_logs
DROP POLICY IF EXISTS "Public select inventory_logs" ON inventory_logs;
DROP POLICY IF EXISTS "Public insert inventory_logs" ON inventory_logs;
DROP POLICY IF EXISTS "public_select_inventory_logs" ON inventory_logs;
DROP POLICY IF EXISTS "public_insert_inventory_logs" ON inventory_logs;

-- locations
DROP POLICY IF EXISTS "Public select locations" ON locations;
DROP POLICY IF EXISTS "Public insert locations" ON locations;
DROP POLICY IF EXISTS "Public update locations" ON locations;
DROP POLICY IF EXISTS "Public delete locations" ON locations;
DROP POLICY IF EXISTS "public_select_locations" ON locations;
DROP POLICY IF EXISTS "public_insert_locations" ON locations;
DROP POLICY IF EXISTS "public_update_locations" ON locations;
DROP POLICY IF EXISTS "public_delete_locations" ON locations;
DROP POLICY IF EXISTS "anon_select_locations" ON locations;

-- maintenance_log_parts
DROP POLICY IF EXISTS "Public select maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "Public insert maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "Public update maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "Public delete maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "public_select_maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "public_insert_maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "public_update_maintenance_log_parts" ON maintenance_log_parts;
DROP POLICY IF EXISTS "public_delete_maintenance_log_parts" ON maintenance_log_parts;

-- maintenance_logs
DROP POLICY IF EXISTS "Public select maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "Public insert maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "Public update maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "Public delete maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "public_select_maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "public_insert_maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "public_update_maintenance_logs" ON maintenance_logs;
DROP POLICY IF EXISTS "public_delete_maintenance_logs" ON maintenance_logs;

-- parts
DROP POLICY IF EXISTS "Public select parts" ON parts;
DROP POLICY IF EXISTS "Public insert parts" ON parts;
DROP POLICY IF EXISTS "Public update parts" ON parts;
DROP POLICY IF EXISTS "Public delete parts" ON parts;
DROP POLICY IF EXISTS "public_select_parts" ON parts;
DROP POLICY IF EXISTS "public_insert_parts" ON parts;
DROP POLICY IF EXISTS "public_update_parts" ON parts;
DROP POLICY IF EXISTS "public_delete_parts" ON parts;
DROP POLICY IF EXISTS "public_read_parts" ON parts;
DROP POLICY IF EXISTS "admin_write_parts" ON parts;

-- ============================================================
-- 5. REPLACE WITH CORRECT POLICIES (authenticated only)
-- ============================================================

-- locations: authenticated read for assigned locations; admin write
CREATE POLICY "auth_select_locations" ON locations FOR SELECT
  TO authenticated USING (user_assigned_location(id));

CREATE POLICY "auth_insert_locations" ON locations FOR INSERT
  TO authenticated WITH CHECK (is_admin());

CREATE POLICY "auth_update_locations" ON locations FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "auth_delete_locations" ON locations FOR DELETE
  TO authenticated USING (is_admin());

-- equipment: scoped to assigned location
CREATE POLICY "auth_select_equipment" ON equipment FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));

CREATE POLICY "auth_insert_equipment" ON equipment FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));

CREATE POLICY "auth_update_equipment" ON equipment FOR UPDATE
  TO authenticated
  USING (user_assigned_location(location_id))
  WITH CHECK (user_assigned_location(location_id));

CREATE POLICY "auth_delete_equipment" ON equipment FOR DELETE
  TO authenticated USING (is_admin());

-- equipment_parts: scoped through equipment's location
CREATE POLICY "auth_select_equipment_parts" ON equipment_parts FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id))
  );

CREATE POLICY "auth_insert_equipment_parts" ON equipment_parts FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id))
  );

CREATE POLICY "auth_update_equipment_parts" ON equipment_parts FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)));

CREATE POLICY "auth_delete_equipment_parts" ON equipment_parts FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id))
  );

-- inventory: authenticated read for assigned locations; admin write
CREATE POLICY "auth_select_inventory" ON inventory FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));

CREATE POLICY "auth_insert_inventory" ON inventory FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));

CREATE POLICY "auth_update_inventory" ON inventory FOR UPDATE
  TO authenticated
  USING (user_assigned_location(location_id))
  WITH CHECK (user_assigned_location(location_id));

CREATE POLICY "auth_delete_inventory" ON inventory FOR DELETE
  TO authenticated USING (is_admin());

-- inventory_logs: authenticated read/insert for assigned locations
CREATE POLICY "auth_select_inventory_logs" ON inventory_logs FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));

CREATE POLICY "auth_insert_inventory_logs" ON inventory_logs FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));

-- maintenance_logs: scoped through equipment's location
CREATE POLICY "auth_select_maintenance_logs" ON maintenance_logs FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id))
  );

CREATE POLICY "auth_insert_maintenance_logs" ON maintenance_logs FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id))
  );

CREATE POLICY "auth_update_maintenance_logs" ON maintenance_logs FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)));

CREATE POLICY "auth_delete_maintenance_logs" ON maintenance_logs FOR DELETE
  TO authenticated USING (is_admin());

-- maintenance_log_parts: scoped through maintenance_logs → equipment
CREATE POLICY "auth_select_maintenance_log_parts" ON maintenance_log_parts FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = maintenance_log_parts.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

CREATE POLICY "auth_insert_maintenance_log_parts" ON maintenance_log_parts FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = maintenance_log_parts.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

CREATE POLICY "auth_update_maintenance_log_parts" ON maintenance_log_parts FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)
  ));

CREATE POLICY "auth_delete_maintenance_log_parts" ON maintenance_log_parts FOR DELETE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = maintenance_log_parts.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

-- parts: authenticated read; admin write
CREATE POLICY "auth_select_parts" ON parts FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "auth_insert_parts" ON parts FOR INSERT
  TO authenticated WITH CHECK (is_admin());

CREATE POLICY "auth_update_parts" ON parts FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "auth_delete_parts" ON parts FOR DELETE
  TO authenticated USING (is_admin());

-- ============================================================
-- 6. user_profiles — ensure complete policy set exists
-- ============================================================

DROP POLICY IF EXISTS "users_read_own_profile" ON user_profiles;
DROP POLICY IF EXISTS "users_update_own_profile" ON user_profiles;
DROP POLICY IF EXISTS "admin_insert_profile" ON user_profiles;
DROP POLICY IF EXISTS "admin_delete_profile" ON user_profiles;

CREATE POLICY "users_read_own_profile" ON user_profiles FOR SELECT
  TO authenticated USING (auth.uid() = id OR is_admin());

CREATE POLICY "users_update_own_profile" ON user_profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id OR is_admin()) WITH CHECK (auth.uid() = id OR is_admin());

CREATE POLICY "admin_insert_profile" ON user_profiles FOR INSERT
  TO authenticated WITH CHECK (is_admin() OR auth.uid() = id);

CREATE POLICY "admin_delete_profile" ON user_profiles FOR DELETE
  TO authenticated USING (is_admin());

-- ============================================================
-- 7. user_location_assignments — ensure complete policy set
-- ============================================================

DROP POLICY IF EXISTS "users_view_own_assignments" ON user_location_assignments;
DROP POLICY IF EXISTS "admin_manage_assignments" ON user_location_assignments;

CREATE POLICY "ula_select" ON user_location_assignments FOR SELECT
  TO authenticated USING (auth.uid() = user_id OR is_admin());

CREATE POLICY "ula_insert" ON user_location_assignments FOR INSERT
  TO authenticated WITH CHECK (is_admin());

CREATE POLICY "ula_update" ON user_location_assignments FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "ula_delete" ON user_location_assignments FOR DELETE
  TO authenticated USING (is_admin());

-- ============================================================
-- 8. companies — tighten anon read (anon no longer needs it)
-- ============================================================

DROP POLICY IF EXISTS "anyone_read_companies" ON companies;
CREATE POLICY "auth_read_companies" ON companies FOR SELECT
  TO authenticated USING (true);
