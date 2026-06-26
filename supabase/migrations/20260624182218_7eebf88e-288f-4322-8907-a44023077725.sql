-- The avatars bucket is already public; the public URL serves files without
-- needing a SELECT policy. Drop the broad listing policy to avoid exposing a
-- full file listing of the bucket.
DROP POLICY IF EXISTS "avatars_select_public" ON storage.objects;