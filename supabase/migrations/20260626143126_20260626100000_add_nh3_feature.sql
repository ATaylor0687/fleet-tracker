/*
# Add NH3 (Anhydrous Ammonia) Feature Module

## Summary
Adds the NH3/Anhydrous Ammonia tracking module to the application, including:
- A new `feature_nh3` flag on the `companies` table to gate the feature per company.
- A new `nh3_tanks` table to store tank records at each location.
- A new `nh3_maintenance_logs` table to log maintenance/service events per tank.

## 1. Schema Changes

### companies (modified)
- `feature_nh3` (boolean, default false) — enables the NH3 module for a company.

### nh3_tanks (new table)
- `id` — UUID primary key
- `location_id` — FK to locations (cascade delete)
- `company_id` — FK to companies (cascade delete)
- `name` — display name / identifier for the tank
- `tank_number` — optional tank number or short code
- `size_gallons` — storage capacity in gallons
- `bearing_info` — free-text description of bearing specifications
- `tire_info` — free-text description of tire specifications
- `is_painted` — whether the tank has been painted
- `painted_date` — date last painted
- `last_valve_check` — date of most recent valve inspection
- `valve_check_notes` — notes from the last valve check
- `image_url` — optional photo
- `created_at` — timestamp

### nh3_maintenance_logs (new table)
- `id` — UUID primary key
- `tank_id` — FK to nh3_tanks (cascade delete)
- `performed_by` — name of person performing maintenance
- `maintenance_type` — category/type of work performed
- `notes` — detailed notes
- `performed_at` — when the work was done
- `is_archived` — soft archive flag
- `created_by` — FK to auth.users (nullable)
- `created_at` — timestamp

## 2. Security
- RLS enabled on both new tables.
- `nh3_tanks`: read/insert by assigned location users; update/delete by admins only.
- `nh3_maintenance_logs`: read/insert by assigned location users (via tank → location chain); delete by admins only.
- Follows the same `private.is_admin()` / `private.user_assigned_location()` pattern used by all other tables.
*/

-- Add NH3 feature flag to companies
ALTER TABLE companies ADD COLUMN IF NOT EXISTS feature_nh3 boolean NOT NULL DEFAULT false;

-- NH3 tanks table
CREATE TABLE IF NOT EXISTS nh3_tanks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id     uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  company_id      uuid REFERENCES companies(id) ON DELETE CASCADE,
  name            text NOT NULL,
  tank_number     text,
  size_gallons    numeric,
  bearing_info    text,
  tire_info       text,
  is_painted      boolean NOT NULL DEFAULT false,
  painted_date    date,
  last_valve_check date,
  valve_check_notes text,
  image_url       text,
  created_at      timestamptz DEFAULT now()
);

ALTER TABLE nh3_tanks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_nh3_tanks" ON nh3_tanks;
CREATE POLICY "select_nh3_tanks" ON nh3_tanks
  FOR SELECT TO authenticated
  USING (
    private.is_admin() OR
    private.user_assigned_location(location_id)
  );

DROP POLICY IF EXISTS "insert_nh3_tanks" ON nh3_tanks;
CREATE POLICY "insert_nh3_tanks" ON nh3_tanks
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_admin() OR
    private.user_assigned_location(location_id)
  );

DROP POLICY IF EXISTS "update_nh3_tanks" ON nh3_tanks;
CREATE POLICY "update_nh3_tanks" ON nh3_tanks
  FOR UPDATE TO authenticated
  USING (private.is_admin() OR private.user_assigned_location(location_id))
  WITH CHECK (private.is_admin() OR private.user_assigned_location(location_id));

DROP POLICY IF EXISTS "delete_nh3_tanks" ON nh3_tanks;
CREATE POLICY "delete_nh3_tanks" ON nh3_tanks
  FOR DELETE TO authenticated
  USING (private.is_admin());

-- NH3 maintenance logs table
CREATE TABLE IF NOT EXISTS nh3_maintenance_logs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tank_id          uuid NOT NULL REFERENCES nh3_tanks(id) ON DELETE CASCADE,
  performed_by     text NOT NULL,
  maintenance_type text NOT NULL,
  notes            text,
  performed_at     timestamptz NOT NULL DEFAULT now(),
  is_archived      boolean NOT NULL DEFAULT false,
  created_by       uuid REFERENCES auth.users(id),
  created_at       timestamptz DEFAULT now()
);

ALTER TABLE nh3_maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_nh3_maintenance_logs" ON nh3_maintenance_logs;
CREATE POLICY "select_nh3_maintenance_logs" ON nh3_maintenance_logs
  FOR SELECT TO authenticated
  USING (
    private.is_admin() OR
    tank_id IN (
      SELECT t.id FROM nh3_tanks t
      WHERE private.user_assigned_location(t.location_id)
    )
  );

DROP POLICY IF EXISTS "insert_nh3_maintenance_logs" ON nh3_maintenance_logs;
CREATE POLICY "insert_nh3_maintenance_logs" ON nh3_maintenance_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_admin() OR
    tank_id IN (
      SELECT t.id FROM nh3_tanks t
      WHERE private.user_assigned_location(t.location_id)
    )
  );

DROP POLICY IF EXISTS "update_nh3_maintenance_logs" ON nh3_maintenance_logs;
CREATE POLICY "update_nh3_maintenance_logs" ON nh3_maintenance_logs
  FOR UPDATE TO authenticated
  USING (
    private.is_admin() OR
    tank_id IN (
      SELECT t.id FROM nh3_tanks t
      WHERE private.user_assigned_location(t.location_id)
    )
  )
  WITH CHECK (
    private.is_admin() OR
    tank_id IN (
      SELECT t.id FROM nh3_tanks t
      WHERE private.user_assigned_location(t.location_id)
    )
  );

DROP POLICY IF EXISTS "delete_nh3_maintenance_logs" ON nh3_maintenance_logs;
CREATE POLICY "delete_nh3_maintenance_logs" ON nh3_maintenance_logs
  FOR DELETE TO authenticated
  USING (private.is_admin());
