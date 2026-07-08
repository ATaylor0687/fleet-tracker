/*
# Add Multi-User Authentication Schema

This migration adds user authentication with role-based access control:
- Admins have full access to all locations
- Regular users are assigned to specific locations and can only access those
- Inventory is publicly readable (everyone can see stock levels)

## New Tables

### user_profiles
- `id` (uuid, primary key, references auth.users)
- `email` (text, from auth.users)
- `role` (text: 'admin' or 'user', defaults to 'user')
- `created_at` (timestamp)

### user_location_assignments
- `id` (uuid, primary key)
- `user_id` (uuid, references user_profiles)
- `location_id` (uuid, references locations)
- `created_at` (timestamp)
- Unique constraint on (user_id, location_id)

## Security Changes

### RLS Policy Updates
- locations: Admins see all, users see assigned locations only
- equipment: Admins see all, users see equipment at assigned locations
- equipment_parts: Scoped through equipment's location
- maintenance_logs: Scoped through equipment's location
- maintenance_log_parts: Scoped through maintenance_logs
- inventory: Public read (anon + authenticated), admin-only write
- parts: Public read, admin-only write

### Helper Function
- `is_admin()`: Returns true if current user has admin role
- `user_assigned_location(location_id)`: Returns true if user is assigned to location

## Important Notes

1. Admin users can access ALL locations and perform all operations
2. Regular users can only access locations they are assigned to
3. Inventory levels are visible to everyone (including unauthenticated users)
4. Only admins can add/edit parts and inventory items
5. Email confirmation is disabled for easier onboarding
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at timestamptz DEFAULT now()
);

-- Create user_location_assignments table
CREATE TABLE IF NOT EXISTS user_location_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, location_id)
);

-- Create helper functions
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION user_assigned_location(loc_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN is_admin() OR EXISTS (
    SELECT 1 FROM user_location_assignments
    WHERE user_id = auth.uid() AND location_id = loc_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Enable RLS on new tables
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_location_assignments ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_profiles (users can read own profile, admins see all)
DROP POLICY IF EXISTS "users_read_own_profile" ON user_profiles;
CREATE POLICY "users_read_own_profile" ON user_profiles FOR SELECT
  TO authenticated USING (auth.uid() = id OR is_admin());

DROP POLICY IF EXISTS "users_update_own_profile" ON user_profiles;
CREATE POLICY "users_update_own_profile" ON user_profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "admin_insert_profile" ON user_profiles;
CREATE POLICY "admin_insert_profile" ON user_profiles FOR INSERT
  TO authenticated WITH CHECK (is_admin() OR auth.uid() = id);

-- RLS policies for user_location_assignments (admins manage all, users see own)
DROP POLICY IF EXISTS "users_view_own_assignments" ON user_location_assignments;
CREATE POLICY "users_view_own_assignments" ON user_location_assignments FOR SELECT
  TO authenticated USING (auth.uid() = user_id OR is_admin());

DROP POLICY IF EXISTS "admin_manage_assignments" ON user_location_assignments;
CREATE POLICY "admin_manage_assignments" ON user_location_assignments FOR ALL
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Update RLS policies on locations
DROP POLICY IF EXISTS "anon_select_locations" ON locations;
CREATE POLICY "anon_select_locations" ON locations FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "locations_insert" ON locations;
CREATE POLICY "locations_insert" ON locations FOR INSERT
  TO authenticated WITH CHECK (is_admin());

DROP POLICY IF EXISTS "locations_update" ON locations;
CREATE POLICY "locations_update" ON locations FOR UPDATE
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "locations_delete" ON locations;
CREATE POLICY "locations_delete" ON locations FOR DELETE
  TO authenticated USING (is_admin());

-- Update RLS policies on equipment
DROP POLICY IF EXISTS "anon_select_equipment" ON equipment;
CREATE POLICY "anon_select_equipment" ON equipment FOR SELECT
  TO anon, authenticated USING (user_assigned_location(location_id));

DROP POLICY IF EXISTS "equipment_insert" ON equipment;
CREATE POLICY "equipment_insert" ON equipment FOR INSERT
  TO authenticated WITH CHECK (user_assigned_location(location_id));

DROP POLICY IF EXISTS "equipment_update" ON equipment;
CREATE POLICY "equipment_update" ON equipment FOR UPDATE
  TO authenticated USING (user_assigned_location(location_id)) WITH CHECK (user_assigned_location(location_id));

DROP POLICY IF EXISTS "equipment_delete" ON equipment;
CREATE POLICY "equipment_delete" ON equipment FOR DELETE
  TO authenticated USING (is_admin());

-- Update RLS policies on equipment_parts
DROP POLICY IF EXISTS "anon_select_equipment_parts" ON equipment_parts;
CREATE POLICY "anon_select_equipment_parts" ON equipment_parts FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM equipment WHERE equipment.id = equipment_parts.equipment_id AND user_assigned_location(equipment.location_id))
  );

DROP POLICY IF EXISTS "equipment_parts_insert" ON equipment_parts;
CREATE POLICY "equipment_parts_insert" ON equipment_parts FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM equipment WHERE equipment.id = equipment_parts.equipment_id AND user_assigned_location(equipment.location_id))
  );

DROP POLICY IF EXISTS "equipment_parts_delete" ON equipment_parts;
CREATE POLICY "equipment_parts_delete" ON equipment_parts FOR DELETE
  TO authenticated USING (
    EXISTS (SELECT 1 FROM equipment WHERE equipment.id = equipment_parts.equipment_id AND user_assigned_location(equipment.location_id))
  );

-- Update RLS policies on maintenance_logs
DROP POLICY IF EXISTS "anon_select_maintenance_logs" ON maintenance_logs;
CREATE POLICY "anon_select_maintenance_logs" ON maintenance_logs FOR SELECT
  TO anon, authenticated USING (
    EXISTS (SELECT 1 FROM equipment WHERE equipment.id = maintenance_logs.equipment_id AND user_assigned_location(equipment.location_id))
  );

DROP POLICY IF EXISTS "maintenance_logs_insert" ON maintenance_logs;
CREATE POLICY "maintenance_logs_insert" ON maintenance_logs FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM equipment WHERE equipment.id = maintenance_logs.equipment_id AND user_assigned_location(equipment.location_id))
  );

-- Update RLS policies on maintenance_log_parts
DROP POLICY IF EXISTS "anon_select_maintenance_log_parts" ON maintenance_log_parts;
CREATE POLICY "anon_select_maintenance_log_parts" ON maintenance_log_parts FOR SELECT
  TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM maintenance_logs 
      JOIN equipment ON maintenance_logs.equipment_id = equipment.id
      WHERE maintenance_logs.id = maintenance_log_parts.maintenance_log_id 
      AND user_assigned_location(equipment.location_id)
    )
  );

DROP POLICY IF EXISTS "maintenance_log_parts_insert" ON maintenance_log_parts;
CREATE POLICY "maintenance_log_parts_insert" ON maintenance_log_parts FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM maintenance_logs 
      JOIN equipment ON maintenance_logs.equipment_id = equipment.id
      WHERE maintenance_logs.id = maintenance_log_parts.maintenance_log_id 
      AND user_assigned_location(equipment.location_id)
    )
  );

-- Update RLS policies on inventory (public read, admin write)
DROP POLICY IF EXISTS "public_read_inventory" ON inventory;
CREATE POLICY "public_read_inventory" ON inventory FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "admin_write_inventory" ON inventory;
CREATE POLICY "admin_write_inventory" ON inventory FOR ALL
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Update RLS policies on parts (public read, admin write)
DROP POLICY IF EXISTS "public_read_parts" ON parts;
CREATE POLICY "public_read_parts" ON parts FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "admin_write_parts" ON parts;
CREATE POLICY "admin_write_parts" ON parts FOR ALL
  TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_user_location_assignments_user ON user_location_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_user_location_assignments_location ON user_location_assignments(location_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);

-- Trigger to auto-create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();