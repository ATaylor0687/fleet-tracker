-- Add inspection schedule to parts catalog
ALTER TABLE parts
  ADD COLUMN IF NOT EXISTS inspection_interval_days INT NOT NULL DEFAULT 0;

-- Track last inspection date per equipment-part assignment
ALTER TABLE equipment_parts
  ADD COLUMN IF NOT EXISTS last_inspected_at TIMESTAMPTZ;
