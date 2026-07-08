-- Add image_url to equipment, parts, and powered_trucks
ALTER TABLE equipment      ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE parts          ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE powered_trucks ADD COLUMN IF NOT EXISTS image_url text;

-- Create storage bucket for item images (public read)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'item-images',
  'item-images',
  true,
  5242880,  -- 5 MB
  ARRAY['image/jpeg','image/png','image/webp','image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: anyone can read (public bucket)
CREATE POLICY "public_read_item_images" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'item-images');

-- Authenticated users can upload
CREATE POLICY "auth_upload_item_images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-images');

-- Authenticated users can update (replace) their uploads
CREATE POLICY "auth_update_item_images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'item-images');

-- Authenticated users can delete
CREATE POLICY "auth_delete_item_images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'item-images');
