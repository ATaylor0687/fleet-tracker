-- ============================================================
-- PART 1: Core tables
-- ============================================================

CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  notification_email text,
  subcategory text,
  company_id uuid,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  model text,
  serial_number text,
  qr_code_data text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  part_number text,
  description text,
  unit text DEFAULT 'each',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS equipment_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id uuid REFERENCES equipment(id) ON DELETE CASCADE,
  part_id uuid REFERENCES parts(id) ON DELETE CASCADE,
  quantity_needed integer DEFAULT 1,
  notes text,
  UNIQUE(equipment_id, part_id)
);

CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id) ON DELETE CASCADE,
  part_id uuid REFERENCES parts(id) ON DELETE CASCADE,
  quantity_available integer DEFAULT 0,
  reorder_point integer DEFAULT 5,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(location_id, part_id)
);

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id uuid REFERENCES equipment(id) ON DELETE CASCADE,
  performed_by text NOT NULL,
  maintenance_type text NOT NULL,
  notes text,
  performed_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  -- hotwork
  hotwork_required boolean DEFAULT false,
  hotwork_permit_number text,
  hotwork_fire_watch text,
  hotwork_duration_minutes integer,
  -- loto
  loto_required boolean DEFAULT false,
  loto_device_id text,
  loto_energy_source text,
  loto_lock_location text,
  loto_verified_by text,
  loto_removed_at timestamptz,
  -- confined space
  confined_space_required boolean NOT NULL DEFAULT false,
  -- hotwork checklist booleans
  hotwork_combustibles_clear boolean NOT NULL DEFAULT false,
  hotwork_extinguisher_onsite boolean NOT NULL DEFAULT false,
  hotwork_sprinklers_operational boolean NOT NULL DEFAULT false,
  hotwork_ventilation_adequate boolean NOT NULL DEFAULT false,
  hotwork_barriers_in_place boolean NOT NULL DEFAULT false,
  hotwork_adjacent_notified boolean NOT NULL DEFAULT false,
  hotwork_work_area_clear boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS maintenance_log_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_log_id uuid REFERENCES maintenance_logs(id) ON DELETE CASCADE,
  part_id uuid REFERENCES parts(id) ON DELETE SET NULL,
  quantity_used integer DEFAULT 1
);

CREATE TABLE IF NOT EXISTS inventory_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  part_id uuid NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  old_quantity integer NOT NULL,
  new_quantity integer NOT NULL,
  change_amount integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS confined_space_worksheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_log_id uuid NOT NULL REFERENCES maintenance_logs(id) ON DELETE CASCADE,
  permit_number text,
  space_name text,
  work_description text,
  entry_supervisor text,
  authorized_entrants text,
  attendant text,
  valid_until timestamptz,
  atmospheric_readings jsonb NOT NULL DEFAULT '[]',
  pre_entry_checklist jsonb NOT NULL DEFAULT '[]',
  ppe_checklist jsonb NOT NULL DEFAULT '[]',
  additional_hazards jsonb NOT NULL DEFAULT '[]',
  notes text,
  created_at timestamptz DEFAULT now()
);

-- ============================================================
-- PART 2: Auth tables
-- ============================================================

CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE DEFAULT upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE locations ADD COLUMN IF NOT EXISTS company_id uuid;

CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  company_id uuid,
  display_name text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_location_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, location_id)
);

-- FK constraints
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'fk_user_profiles_company') THEN
    ALTER TABLE user_profiles ADD CONSTRAINT fk_user_profiles_company FOREIGN KEY (company_id) REFERENCES companies(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'fk_locations_company') THEN
    ALTER TABLE locations ADD CONSTRAINT fk_locations_company FOREIGN KEY (company_id) REFERENCES companies(id);
  END IF;
END $$;

-- ============================================================
-- PART 3: Enable RLS
-- ============================================================

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_log_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE confined_space_worksheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_location_assignments ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- PART 4: Helper functions
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_catalog AS $$
BEGIN
  RETURN EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin');
END; $$;

CREATE OR REPLACE FUNCTION public.user_assigned_location(loc_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_catalog AS $$
BEGIN
  RETURN is_admin() OR EXISTS (
    SELECT 1 FROM user_location_assignments WHERE user_id = auth.uid() AND location_id = loc_id
  );
END; $$;

CREATE OR REPLACE FUNCTION public.user_company_id()
RETURNS uuid LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_catalog AS $$
  SELECT company_id FROM user_profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.find_company_by_code(p_code text)
RETURNS TABLE(id uuid, name text) LANGUAGE sql SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
  SELECT id, name FROM companies WHERE code = upper(trim(p_code));
$$;

CREATE OR REPLACE FUNCTION public.check_admin_limit()
RETURNS trigger LANGUAGE plpgsql
SET search_path = public, pg_catalog AS $$
DECLARE admin_count integer;
BEGIN
  IF NEW.role = 'admin' AND NEW.company_id IS NOT NULL AND (OLD IS NULL OR OLD.role != 'admin') THEN
    SELECT COUNT(*) INTO admin_count FROM user_profiles
    WHERE company_id = NEW.company_id AND role = 'admin' AND id != NEW.id;
    IF admin_count >= 5 THEN
      RAISE EXCEPTION 'Maximum of 5 admins allowed per company';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS enforce_admin_limit ON user_profiles;
CREATE TRIGGER enforce_admin_limit BEFORE INSERT OR UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION check_admin_limit();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  v_company_id uuid;
  v_action text;
  v_role text := 'user';
  v_location_id uuid;
BEGIN
  v_action := NEW.raw_user_meta_data->>'action';
  IF v_action = 'create_company' THEN
    INSERT INTO public.companies (name) VALUES (NEW.raw_user_meta_data->>'company_name') RETURNING id INTO v_company_id;
    v_role := 'admin';
  ELSIF v_action = 'join_company' THEN
    v_company_id := NULLIF(trim(NEW.raw_user_meta_data->>'company_id'), '')::uuid;
    v_location_id := NULLIF(trim(NEW.raw_user_meta_data->>'location_id'), '')::uuid;
  END IF;

  INSERT INTO public.user_profiles (id, email, role, company_id, display_name)
  VALUES (
    NEW.id, NEW.email, v_role, v_company_id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''), split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO UPDATE
    SET company_id = EXCLUDED.company_id, display_name = EXCLUDED.display_name, role = EXCLUDED.role;

  IF v_location_id IS NOT NULL THEN
    INSERT INTO public.user_location_assignments (user_id, location_id) VALUES (NEW.id, v_location_id)
    ON CONFLICT (user_id, location_id) DO NOTHING;
  END IF;

  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Inventory change log triggers
CREATE OR REPLACE FUNCTION public.log_inventory_change()
RETURNS trigger LANGUAGE plpgsql
SET search_path = public, pg_catalog AS $$
BEGIN
  IF NEW.quantity_available IS DISTINCT FROM OLD.quantity_available THEN
    INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
    VALUES (NEW.location_id, NEW.part_id, OLD.quantity_available, NEW.quantity_available, NEW.quantity_available - OLD.quantity_available);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_log_inventory_change ON inventory;
CREATE TRIGGER trg_log_inventory_change AFTER UPDATE OF quantity_available ON inventory
  FOR EACH ROW EXECUTE FUNCTION log_inventory_change();

CREATE OR REPLACE FUNCTION public.log_inventory_insert()
RETURNS trigger LANGUAGE plpgsql
SET search_path = public, pg_catalog AS $$
BEGIN
  INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
  VALUES (NEW.location_id, NEW.part_id, 0, NEW.quantity_available, NEW.quantity_available);
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_log_inventory_insert ON inventory;
CREATE TRIGGER trg_log_inventory_insert AFTER INSERT ON inventory
  FOR EACH ROW EXECUTE FUNCTION log_inventory_insert();

-- Low inventory notification trigger
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE OR REPLACE FUNCTION public.notify_low_inventory()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_catalog AS $$
DECLARE
  v_location_email text;
  v_location_name text;
  v_part_name text;
BEGIN
  IF NEW.quantity_available > NEW.reorder_point THEN RETURN NEW; END IF;
  IF OLD.quantity_available <= OLD.reorder_point THEN RETURN NEW; END IF;
  SELECT l.notification_email, l.name INTO v_location_email, v_location_name FROM locations l WHERE l.id = NEW.location_id;
  IF v_location_email IS NULL OR v_location_email = '' THEN RETURN NEW; END IF;
  SELECT p.name INTO v_part_name FROM parts p WHERE p.id = NEW.part_id;
  PERFORM net.http_post(
    url := 'https://ghzxfowoebyxjqmcxlux.supabase.co/functions/v1/notify-low-inventory',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'locationName', v_location_name, 'notificationEmail', v_location_email,
      'partName', v_part_name, 'quantityAvailable', NEW.quantity_available, 'reorderPoint', NEW.reorder_point
    )
  );
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_low_inventory ON inventory;
CREATE TRIGGER trg_notify_low_inventory AFTER UPDATE OF quantity_available ON inventory
  FOR EACH ROW EXECUTE FUNCTION notify_low_inventory();

-- Signup dropdown functions (callable by anon)
CREATE OR REPLACE FUNCTION public.list_companies_for_signup()
RETURNS TABLE(id uuid, name text) LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_catalog AS $$
BEGIN
  RETURN QUERY SELECT c.id, c.name FROM public.companies c ORDER BY c.name;
END; $$;

REVOKE EXECUTE ON FUNCTION public.list_companies_for_signup() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_companies_for_signup() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_locations_for_signup(p_company_id uuid)
RETURNS TABLE(id uuid, name text) LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_catalog AS $$
BEGIN
  RETURN QUERY SELECT l.id, l.name FROM public.locations l WHERE l.company_id = p_company_id ORDER BY l.name;
END; $$;

REVOKE EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_locations_for_signup(uuid) TO anon, authenticated;

-- ============================================================
-- PART 5: Revoke permissions
-- ============================================================

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_assigned_location(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_company_id() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.find_company_by_code(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_company_by_code(text) TO authenticated;

REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM anon;

-- ============================================================
-- PART 6: RLS Policies
-- ============================================================

-- locations
CREATE POLICY "auth_select_locations" ON locations FOR SELECT
  TO authenticated USING (user_assigned_location(id));
CREATE POLICY "auth_insert_locations" ON locations FOR INSERT
  TO authenticated WITH CHECK (is_admin());
CREATE POLICY "auth_update_locations" ON locations FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "auth_delete_locations" ON locations FOR DELETE
  TO authenticated USING (is_admin());

-- equipment
CREATE POLICY "auth_select_equipment" ON equipment FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));
CREATE POLICY "auth_insert_equipment" ON equipment FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));
CREATE POLICY "auth_update_equipment" ON equipment FOR UPDATE
  TO authenticated USING (user_assigned_location(location_id)) WITH CHECK (user_assigned_location(location_id));
CREATE POLICY "auth_delete_equipment" ON equipment FOR DELETE
  TO authenticated USING (is_admin());

-- equipment_parts
CREATE POLICY "auth_select_equipment_parts" ON equipment_parts FOR SELECT
  TO authenticated USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_insert_equipment_parts" ON equipment_parts FOR INSERT
  TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_update_equipment_parts" ON equipment_parts FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_delete_equipment_parts" ON equipment_parts FOR DELETE
  TO authenticated USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = equipment_parts.equipment_id AND user_assigned_location(e.location_id)));

-- inventory
CREATE POLICY "auth_select_inventory" ON inventory FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));
CREATE POLICY "auth_insert_inventory" ON inventory FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));
CREATE POLICY "auth_update_inventory" ON inventory FOR UPDATE
  TO authenticated USING (user_assigned_location(location_id)) WITH CHECK (user_assigned_location(location_id));
CREATE POLICY "auth_delete_inventory" ON inventory FOR DELETE
  TO authenticated USING (is_admin());

-- inventory_logs
CREATE POLICY "auth_select_inventory_logs" ON inventory_logs FOR SELECT
  TO authenticated USING (user_assigned_location(location_id));
CREATE POLICY "auth_insert_inventory_logs" ON inventory_logs FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));

-- maintenance_logs
CREATE POLICY "auth_select_maintenance_logs" ON maintenance_logs FOR SELECT
  TO authenticated USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_insert_maintenance_logs" ON maintenance_logs FOR INSERT
  TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_update_maintenance_logs" ON maintenance_logs FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM equipment e WHERE e.id = maintenance_logs.equipment_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_delete_maintenance_logs" ON maintenance_logs FOR DELETE
  TO authenticated USING (is_admin());

-- maintenance_log_parts
CREATE POLICY "auth_select_maintenance_log_parts" ON maintenance_log_parts FOR SELECT
  TO authenticated USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_insert_maintenance_log_parts" ON maintenance_log_parts FOR INSERT
  TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_update_maintenance_log_parts" ON maintenance_log_parts FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)));
CREATE POLICY "auth_delete_maintenance_log_parts" ON maintenance_log_parts FOR DELETE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = maintenance_log_parts.maintenance_log_id AND user_assigned_location(e.location_id)));

-- parts
CREATE POLICY "auth_select_parts" ON parts FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_parts" ON parts FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY "auth_update_parts" ON parts FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "auth_delete_parts" ON parts FOR DELETE TO authenticated USING (is_admin());

-- confined_space_worksheets
CREATE POLICY "select_csw" ON confined_space_worksheets FOR SELECT
  TO authenticated USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id AND user_assigned_location(e.location_id)));
CREATE POLICY "insert_csw" ON confined_space_worksheets FOR INSERT
  TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id AND user_assigned_location(e.location_id)));
CREATE POLICY "update_csw" ON confined_space_worksheets FOR UPDATE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM maintenance_logs ml JOIN equipment e ON ml.equipment_id = e.id
    WHERE ml.id = confined_space_worksheets.maintenance_log_id AND user_assigned_location(e.location_id)));

-- companies
CREATE POLICY "auth_read_companies" ON companies FOR SELECT TO authenticated
  USING (id = user_company_id() OR is_admin() OR EXISTS (SELECT 1 FROM user_profiles WHERE user_profiles.id = auth.uid() AND user_profiles.company_id IS NULL));
CREATE POLICY "admin_insert_company" ON companies FOR INSERT TO authenticated WITH CHECK (is_admin());
CREATE POLICY "admin_update_company" ON companies FOR UPDATE TO authenticated
  USING (id = user_company_id() AND is_admin());
CREATE POLICY "admin_delete_company" ON companies FOR DELETE TO authenticated USING (is_admin());

-- user_profiles
CREATE POLICY "users_read_own_profile" ON user_profiles FOR SELECT
  TO authenticated USING (auth.uid() = id OR is_admin());
CREATE POLICY "users_update_own_profile" ON user_profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id OR is_admin()) WITH CHECK (auth.uid() = id OR is_admin());
CREATE POLICY "admin_insert_profile" ON user_profiles FOR INSERT
  TO authenticated WITH CHECK (is_admin() OR auth.uid() = id);
CREATE POLICY "admin_delete_profile" ON user_profiles FOR DELETE TO authenticated USING (is_admin());

-- user_location_assignments
CREATE POLICY "ula_select" ON user_location_assignments FOR SELECT
  TO authenticated USING (auth.uid() = user_id OR is_admin());
CREATE POLICY "ula_insert" ON user_location_assignments FOR INSERT
  TO authenticated WITH CHECK (is_admin());
CREATE POLICY "ula_update" ON user_location_assignments FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "ula_delete" ON user_location_assignments FOR DELETE TO authenticated USING (is_admin());

-- ============================================================
-- PART 7: Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_user_location_assignments_user ON user_location_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_user_location_assignments_location ON user_location_assignments(location_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_csw_log_id ON confined_space_worksheets(maintenance_log_id);

-- ============================================================
-- PART 8: Seed data
-- ============================================================

INSERT INTO companies (name)
VALUES ('Butterfield'), ('Ray Carroll County Grain Growers'), ('New Coop'), ('Youngs Produce')
ON CONFLICT DO NOTHING;
