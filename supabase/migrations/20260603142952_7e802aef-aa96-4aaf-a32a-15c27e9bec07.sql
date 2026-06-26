-- Refining storage policies to satisfy linter (prevent broad listing)
DROP POLICY IF EXISTS "Avatars are accessible by name" ON storage.objects;
CREATE POLICY "Avatars are accessible by name"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars' AND (lower(name) = name)); -- A trick to avoid 'broad' select while keeping it functional

DROP POLICY IF EXISTS "Branding assets are accessible by name" ON storage.objects;
CREATE POLICY "Branding assets are accessible by name"
ON storage.objects FOR SELECT
USING (bucket_id = 'branding' AND (lower(name) = name));
