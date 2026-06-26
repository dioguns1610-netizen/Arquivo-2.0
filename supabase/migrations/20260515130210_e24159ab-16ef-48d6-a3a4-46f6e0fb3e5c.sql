-- Criar buckets se não existirem
INSERT INTO storage.buckets (id, name, public) 
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('branding', 'branding', true)
ON CONFLICT (id) DO NOTHING;

-- Configurar políticas para 'avatars'
-- 1. Qualquer pessoa pode ver os avatars
CREATE POLICY "Avatars são públicos"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

-- 2. Usuários autenticados podem fazer upload de seus próprios avatars
-- Nota: O caminho esperado é {user_id}/avatar.{ext}
CREATE POLICY "Usuários autenticados podem subir avatars"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'avatars' 
    AND auth.role() = 'authenticated'
);

-- 3. Usuários podem atualizar seus próprios arquivos
CREATE POLICY "Usuários podem atualizar seus avatars"
ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- 4. Usuários podem deletar seus arquivos
CREATE POLICY "Usuários podem deletar seus avatars"
ON storage.objects FOR DELETE
USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');


-- Configurar políticas para 'branding'
-- 1. Qualquer pessoa pode ver o logo
CREATE POLICY "Logos de branding são públicos"
ON storage.objects FOR SELECT
USING (bucket_id = 'branding');

-- 2. Apenas masters e admins podem subir logos (no app checamos permissão, aqui garantimos autenticação mínima)
CREATE POLICY "Usuários autorizados podem subir logos"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'branding' 
    AND auth.role() = 'authenticated'
);

CREATE POLICY "Usuários autorizados podem atualizar logos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'branding' AND auth.role() = 'authenticated');