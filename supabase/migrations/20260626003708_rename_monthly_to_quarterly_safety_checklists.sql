-- Drop the old check constraint and add quarterly
ALTER TABLE equipment_safety_checklists
  DROP CONSTRAINT IF EXISTS equipment_safety_checklists_frequency_check;

ALTER TABLE equipment_safety_checklists
  ADD CONSTRAINT equipment_safety_checklists_frequency_check
  CHECK (frequency IN ('daily', 'weekly', 'quarterly'));

-- Migrate any existing monthly records to quarterly
UPDATE equipment_safety_checklists SET frequency = 'quarterly' WHERE frequency = 'monthly';
