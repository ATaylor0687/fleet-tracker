ALTER TABLE maintenance_logs
  ADD COLUMN IF NOT EXISTS loto_energy_source     text,
  ADD COLUMN IF NOT EXISTS loto_lock_location      text,
  ADD COLUMN IF NOT EXISTS hotwork_combustibles_clear    boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_extinguisher_onsite   boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_sprinklers_operational boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_ventilation_adequate  boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_barriers_in_place     boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_adjacent_notified     boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hotwork_work_area_clear       boolean NOT NULL DEFAULT false;
