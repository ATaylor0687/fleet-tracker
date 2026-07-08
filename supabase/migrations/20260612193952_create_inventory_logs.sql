CREATE TABLE inventory_logs (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id     uuid        NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  part_id         uuid        NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  old_quantity    integer     NOT NULL,
  new_quantity    integer     NOT NULL,
  change_amount   integer     NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE inventory_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_select_inventory_logs" ON inventory_logs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_insert_inventory_logs" ON inventory_logs FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Trigger: log every quantity change (UPDATE)
CREATE OR REPLACE FUNCTION log_inventory_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.quantity_available IS DISTINCT FROM OLD.quantity_available THEN
    INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
    VALUES (
      NEW.location_id,
      NEW.part_id,
      OLD.quantity_available,
      NEW.quantity_available,
      NEW.quantity_available - OLD.quantity_available
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_inventory_change
  AFTER UPDATE OF quantity_available ON inventory
  FOR EACH ROW EXECUTE FUNCTION log_inventory_change();

-- Trigger: log initial inventory addition (INSERT)
CREATE OR REPLACE FUNCTION log_inventory_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO inventory_logs (location_id, part_id, old_quantity, new_quantity, change_amount)
  VALUES (NEW.location_id, NEW.part_id, 0, NEW.quantity_available, NEW.quantity_available);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_inventory_insert
  AFTER INSERT ON inventory
  FOR EACH ROW EXECUTE FUNCTION log_inventory_insert();
