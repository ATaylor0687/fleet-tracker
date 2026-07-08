-- Remove the broad SELECT policy on storage.objects for the item-images bucket.
-- Public bucket objects are served via the /storage/v1/object/public/ endpoint
-- which bypasses RLS entirely, so no SELECT policy is needed for URL access.
-- The old policy allowed clients to list/enumerate all stored files, which is unnecessary.
DROP POLICY IF EXISTS "public_read_item_images" ON storage.objects;
