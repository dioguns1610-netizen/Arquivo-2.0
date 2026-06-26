-- Recreate avatar storage policies robustly.
-- The previous single policies combined the per-user folder check with a
-- has_role() call in the same OR expression. For non-admin users (e.g. 'consulta')
-- this evaluation was rejecting otherwise valid uploads to their own folder.
-- We split each operation into a clean self-folder policy (no function call)
-- and a separate admin policy.

DROP POLICY IF EXISTS "avatars_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "avatars_update_own" ON storage.objects;
DROP POLICY IF EXISTS "avatars_delete_own" ON storage.objects;

-- Public read (bucket is public, but an explicit SELECT policy makes the
-- authenticated object endpoint work too)
DROP POLICY IF EXISTS "avatars_select_public" ON storage.objects;
CREATE POLICY "avatars_select_public"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'avatars');

-- INSERT: a user can upload into their own folder
CREATE POLICY "avatars_insert_own"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (auth.uid())::text
);

-- UPDATE: a user can update files in their own folder
CREATE POLICY "avatars_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (auth.uid())::text
)
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (auth.uid())::text
);

-- DELETE: a user can delete files in their own folder
CREATE POLICY "avatars_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (auth.uid())::text
);

-- Admins (master/admin) can manage every avatar
DROP POLICY IF EXISTS "avatars_admin_all" ON storage.objects;
CREATE POLICY "avatars_admin_all"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'avatars' AND public.has_role(ARRAY['master','admin']))
WITH CHECK (bucket_id = 'avatars' AND public.has_role(ARRAY['master','admin']));