-- Formal portrait photo support for RT 003 / RW 06 Officials (Beranda Susunan Pengurus)
-- Public read for official portraits displayed on Beranda; write strictly restricted to Ketua RT, Sekretaris & Super Admin.

ALTER TABLE public.officials
  ADD COLUMN IF NOT EXISTS photo_path text,
  ADD COLUMN IF NOT EXISTS photo_url text;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'official-photos',
  'official-photos',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "official_photos_public_read" ON storage.objects;
CREATE POLICY "official_photos_public_read"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'official-photos');

DROP POLICY IF EXISTS "official_photos_admin_insert" ON storage.objects;
CREATE POLICY "official_photos_admin_insert"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'official-photos'
  AND (SELECT private.has_role(ARRAY['ketua_rt'::text, 'sekretaris'::text]))
);

DROP POLICY IF EXISTS "official_photos_admin_update" ON storage.objects;
CREATE POLICY "official_photos_admin_update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'official-photos'
  AND (SELECT private.has_role(ARRAY['ketua_rt'::text, 'sekretaris'::text]))
)
WITH CHECK (
  bucket_id = 'official-photos'
  AND (SELECT private.has_role(ARRAY['ketua_rt'::text, 'sekretaris'::text]))
);

DROP POLICY IF EXISTS "official_photos_admin_delete" ON storage.objects;
CREATE POLICY "official_photos_admin_delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'official-photos'
  AND (SELECT private.has_role(ARRAY['ketua_rt'::text, 'sekretaris'::text]))
);
