CREATE OR REPLACE FUNCTION auto_archive_old_truck_inspections(p_truck_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  archived_count integer;
BEGIN
  UPDATE truck_inspections
  SET is_archived = true
  WHERE truck_id = p_truck_id
    AND is_archived = false
    AND inspection_date < (current_date - interval '30 days');

  GET DIAGNOSTICS archived_count = ROW_COUNT;
  RETURN archived_count;
END;
$$;

GRANT EXECUTE ON FUNCTION auto_archive_old_truck_inspections(uuid) TO authenticated;
