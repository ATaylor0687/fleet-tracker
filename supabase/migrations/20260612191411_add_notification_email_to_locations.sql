ALTER TABLE locations ADD COLUMN IF NOT EXISTS notification_email text;

-- Enable pg_net for outbound HTTP calls from triggers
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Function that fires when inventory quantity drops to/below reorder point
CREATE OR REPLACE FUNCTION notify_low_inventory()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_location_email text;
  v_location_name  text;
  v_part_name      text;
  v_supabase_url   text := current_setting('app.supabase_url', true);
  v_service_key    text := current_setting('app.service_role_key', true);
BEGIN
  -- Only fire when quantity drops to or below the reorder point
  IF NEW.quantity_available > NEW.reorder_point THEN
    RETURN NEW;
  END IF;
  -- Skip if it was already low before (avoid spam on every save)
  IF OLD.quantity_available <= OLD.reorder_point THEN
    RETURN NEW;
  END IF;

  SELECT l.notification_email, l.name
  INTO v_location_email, v_location_name
  FROM locations l
  WHERE l.id = NEW.location_id;

  IF v_location_email IS NULL OR v_location_email = '' THEN
    RETURN NEW;
  END IF;

  SELECT p.name INTO v_part_name
  FROM parts p
  WHERE p.id = NEW.part_id;

  -- Call the edge function asynchronously via pg_net
  PERFORM net.http_post(
    url     := v_supabase_url || '/functions/v1/notify-low-inventory',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_service_key
    ),
    body    := jsonb_build_object(
      'locationName',      v_location_name,
      'notificationEmail', v_location_email,
      'partName',          v_part_name,
      'quantityAvailable', NEW.quantity_available,
      'reorderPoint',      NEW.reorder_point
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_low_inventory ON inventory;
CREATE TRIGGER trg_notify_low_inventory
  AFTER UPDATE OF quantity_available ON inventory
  FOR EACH ROW EXECUTE FUNCTION notify_low_inventory();
