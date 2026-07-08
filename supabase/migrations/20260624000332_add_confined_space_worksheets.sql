-- Add confined_space_required flag to maintenance_logs
ALTER TABLE maintenance_logs
  ADD COLUMN IF NOT EXISTS confined_space_required boolean NOT NULL DEFAULT false;

-- Confined space worksheets table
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

ALTER TABLE confined_space_worksheets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_csw" ON confined_space_worksheets FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = confined_space_worksheets.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

CREATE POLICY "insert_csw" ON confined_space_worksheets FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = confined_space_worksheets.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

CREATE POLICY "update_csw" ON confined_space_worksheets FOR UPDATE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM maintenance_logs ml
      JOIN equipment e ON ml.equipment_id = e.id
      WHERE ml.id = confined_space_worksheets.maintenance_log_id
        AND user_assigned_location(e.location_id)
    )
  );

CREATE INDEX IF NOT EXISTS idx_csw_log_id ON confined_space_worksheets(maintenance_log_id);
