/*
  # Maintenance Tracking App Schema

  ## Overview
  Full schema for tracking equipment maintenance, parts catalogs, and inventory
  across multiple physical locations.

  ## New Tables

  ### locations
  - Physical sites where equipment is installed (e.g., Fertilizer Terminal)
  - Fields: id, name, description, created_at

  ### equipment
  - Individual pieces of equipment at each location
  - Each has a unique QR code data string for scanning
  - Fields: id, location_id, name, description, model, serial_number, qr_code_data, created_at

  ### parts
  - Global catalog of all parts used across the system
  - Fields: id, name, part_number, description, unit, created_at

  ### equipment_parts
  - Links parts to specific equipment (what parts each machine uses)
  - Fields: id, equipment_id, part_id, quantity_needed, notes

  ### inventory
  - Available stock of parts at each location
  - Tracks reorder points for low-stock alerts
  - Fields: id, location_id, part_id, quantity_available, reorder_point, updated_at

  ### maintenance_logs
  - Historical maintenance records for each piece of equipment
  - Fields: id, equipment_id, performed_by, maintenance_type, notes, performed_at, created_at

  ### maintenance_log_parts
  - Parts consumed during each maintenance event
  - Fields: id, maintenance_log_id, part_id, quantity_used

  ## Security
  - RLS enabled on all tables
  - Public read/write access (no auth required for this app)

  ## Seed Data
  - Fertilizer Terminal location pre-seeded
*/

CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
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
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance_log_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_log_id uuid REFERENCES maintenance_logs(id) ON DELETE CASCADE,
  part_id uuid REFERENCES parts(id) ON DELETE SET NULL,
  quantity_used integer DEFAULT 1
);

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_log_parts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public select locations" ON locations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert locations" ON locations FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update locations" ON locations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete locations" ON locations FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select equipment" ON equipment FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert equipment" ON equipment FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update equipment" ON equipment FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete equipment" ON equipment FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select parts" ON parts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert parts" ON parts FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update parts" ON parts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete parts" ON parts FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select equipment_parts" ON equipment_parts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert equipment_parts" ON equipment_parts FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update equipment_parts" ON equipment_parts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete equipment_parts" ON equipment_parts FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select inventory" ON inventory FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert inventory" ON inventory FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update inventory" ON inventory FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete inventory" ON inventory FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select maintenance_logs" ON maintenance_logs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert maintenance_logs" ON maintenance_logs FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update maintenance_logs" ON maintenance_logs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete maintenance_logs" ON maintenance_logs FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "Public select maintenance_log_parts" ON maintenance_log_parts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public insert maintenance_log_parts" ON maintenance_log_parts FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public update maintenance_log_parts" ON maintenance_log_parts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public delete maintenance_log_parts" ON maintenance_log_parts FOR DELETE TO anon, authenticated USING (true);

INSERT INTO locations (name, description)
VALUES ('Fertilizer Terminal', 'Primary fertilizer processing and distribution terminal')
ON CONFLICT DO NOTHING;
