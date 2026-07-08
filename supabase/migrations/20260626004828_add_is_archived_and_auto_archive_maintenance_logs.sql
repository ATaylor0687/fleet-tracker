-- Add is_archived column to maintenance_logs
ALTER TABLE maintenance_logs ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_archived ON maintenance_logs(equipment_id, is_archived);

-- Add update policy so authenticated users can archive/unarchive logs for their company's equipment
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'maintenance_logs' AND policyname = 'update_maintenance_log_archive'
  ) THEN
    EXECUTE $pol$
      CREATE POLICY "update_maintenance_log_archive" ON maintenance_logs
        FOR UPDATE TO authenticated
        USING (
          equipment_id IN (
            SELECT e.id FROM equipment e
            JOIN locations l ON e.location_id = l.id
            WHERE l.company_id = private.user_company_id()
          )
        )
        WITH CHECK (
          equipment_id IN (
            SELECT e.id FROM equipment e
            JOIN locations l ON e.location_id = l.id
            WHERE l.company_id = private.user_company_id()
          )
        );
    $pol$;
  END IF;
END;
$$;

-- Auto-archive function: marks logs older than 1 year as archived
CREATE OR REPLACE FUNCTION auto_archive_old_maintenance_logs(p_equipment_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  archived_count integer;
BEGIN
  UPDATE maintenance_logs
  SET is_archived = true
  WHERE equipment_id = p_equipment_id
    AND is_archived = false
    AND performed_at < (now() - interval '1 year');

  GET DIAGNOSTICS archived_count = ROW_COUNT;
  RETURN archived_count;
END;
$$;

GRANT EXECUTE ON FUNCTION auto_archive_old_maintenance_logs(uuid) TO authenticated;
