-- Storage policies for avatars
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Public Access" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Update" ON storage.objects;
END $$;

CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated Update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- Storage policies for documentos
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Authenticated Access" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Upload Docs" ON storage.objects;
END $$;

CREATE POLICY "Authenticated Access" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'documentos');
CREATE POLICY "Authenticated Upload Docs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'documentos');

-- Storage policies for branding
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Branding Public Access" ON storage.objects;
    DROP POLICY IF EXISTS "Branding Admin Upload" ON storage.objects;
END $$;

CREATE POLICY "Branding Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'branding');
CREATE POLICY "Branding Admin Upload" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'branding' AND public.has_role(ARRAY['master', 'admin']));
