CREATE OR REPLACE FUNCTION notify_low_inventory()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_location_email text;
  v_location_name  text;
  v_part_name      text;
BEGIN
  IF NEW.quantity_available > NEW.reorder_point THEN
    RETURN NEW;
  END IF;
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

  PERFORM net.http_post(
    url     := 'https://ghzxfowoebyxjqmcxlux.supabase.co/functions/v1/notify-low-inventory',
    headers := jsonb_build_object('Content-Type', 'application/json'),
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
