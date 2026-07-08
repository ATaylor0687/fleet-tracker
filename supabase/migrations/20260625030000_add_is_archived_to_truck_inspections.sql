ALTER TABLE truck_inspections ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_truck_inspections_archived ON truck_inspections(truck_id, is_archived);
