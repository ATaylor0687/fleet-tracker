CREATE TABLE IF NOT EXISTS equipment_safety_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id uuid NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  checked_by text NOT NULL,
  check_date date NOT NULL,
  items jsonb NOT NULL DEFAULT '[]',
  all_pass boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_safety_checklists_equipment_id ON equipment_safety_checklists(equipment_id);
CREATE INDEX IF NOT EXISTS idx_safety_checklists_freq ON equipment_safety_checklists(equipment_id, frequency, check_date DESC);

ALTER TABLE equipment_safety_checklists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_safety_checklists" ON equipment_safety_checklists
  FOR SELECT TO authenticated
  USING (
    equipment_id IN (
      SELECT e.id FROM equipment e
      JOIN locations l ON e.location_id = l.id
      WHERE l.company_id = private.user_company_id()
    )
  );

CREATE POLICY "insert_safety_checklists" ON equipment_safety_checklists
  FOR INSERT TO authenticated
  WITH CHECK (
    equipment_id IN (
      SELECT e.id FROM equipment e
      JOIN locations l ON e.location_id = l.id
      WHERE l.company_id = private.user_company_id()
    )
  );

CREATE POLICY "update_safety_checklists" ON equipment_safety_checklists
  FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

CREATE POLICY "delete_safety_checklists" ON equipment_safety_checklists
  FOR DELETE TO authenticated
  USING (private.is_admin());
