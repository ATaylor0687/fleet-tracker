/*
  # Add Hotwork Permit Fields to Maintenance Logs

  Safety-critical fields for tracking hotwork permits during maintenance:
  - hotwork_required: whether a hotwork permit was required for this maintenance
  - hotwork_permit_number: the permit number issued
  - hotwork_fire_watch: person assigned as fire watch
  - hotwork_duration_minutes: duration of fire watch in minutes
*/

ALTER TABLE maintenance_logs
ADD COLUMN hotwork_required boolean DEFAULT false,
ADD COLUMN hotwork_permit_number text,
ADD COLUMN hotwork_fire_watch text,
ADD COLUMN hotwork_duration_minutes integer;