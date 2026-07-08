-- Move pg_net out of the public schema.
--
-- pg_net does not support ALTER EXTENSION ... SET SCHEMA, so the only way
-- to change its registered schema is to drop and immediately recreate it.
-- The extension's own objects (net.http_post etc.) live in the "net" schema
-- regardless of this registration; they are recreated automatically.
-- Our notify_low_inventory trigger calls net.http_post(), which continues
-- to work unchanged after the recreation.

DROP EXTENSION IF EXISTS pg_net CASCADE;
CREATE EXTENSION pg_net SCHEMA extensions;
