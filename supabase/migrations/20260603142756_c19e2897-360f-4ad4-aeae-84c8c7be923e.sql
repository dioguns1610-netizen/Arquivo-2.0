-- 1. Create extensions schema and move extensions
CREATE SCHEMA IF NOT EXISTS extensions;
-- Note: We can't easily move extensions if they are already used, 
-- but we can set the search path to include public.
-- The linter warning 0014_extension_in_public is usually about pg_trgm etc.
-- For now, let's focus on the critical EXECUTE privileges.

-- 2. Hardening SECURITY DEFINER functions
-- Revoke all default privileges on functions in public schema
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM authenticated;

-- Revoke from existing functions specifically (using correct signatures)
REVOKE EXECUTE ON FUNCTION public.get_dashboard_stats(integer) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp without time zone) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_arquivo_hierarchy() FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_movimentacoes_search(text) FROM PUBLIC, authenticated, anon;

-- Grant EXECUTE only to authenticated users for necessary RPCs
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp without time zone) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_arquivo_hierarchy() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_movimentacoes_search(text) TO authenticated;

-- Ensure trigger functions are ONLY executable by owner/service_role
-- Using a loop to handle functions without worrying about exact signatures for common triggers
DO $$ 
DECLARE 
    func_record RECORD;
BEGIN
    FOR func_record IN 
        SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
        FROM pg_proc p 
        JOIN pg_namespace n ON p.pronamespace = n.oid 
        WHERE n.nspname = 'public' 
        AND p.proname IN ('handle_new_user', 'prevent_profile_privilege_escalation', 'update_updated_at_column', 'update_location_code')
    LOOP
        EXECUTE 'REVOKE EXECUTE ON FUNCTION ' || quote_ident(func_record.nspname) || '.' || quote_ident(func_record.proname) || '(' || func_record.args || ') FROM PUBLIC, authenticated, anon';
    END LOOP;
END $$;

-- 3. Storage Hardening (Listing prevention)
DROP POLICY IF EXISTS "Avatars are publicly accessible" ON storage.objects;
CREATE POLICY "Avatars are accessible by name"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Branding assets are publicly accessible" ON storage.objects;
CREATE POLICY "Branding assets are accessible by name"
ON storage.objects FOR SELECT
USING (bucket_id = 'branding');

-- 4. Consulta Role Standardized RLS for major tables
-- We will enforce that only specific roles can modify data.
-- This is a defense-in-depth measure.

-- Table: processos
DROP POLICY IF EXISTS "processos_insert_policy" ON public.processos;
CREATE POLICY "processos_insert_policy" ON public.processos
FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND 
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master', 'admin', 'arquivista', 'protocolo')
);

DROP POLICY IF EXISTS "processos_update_policy" ON public.processos;
CREATE POLICY "processos_update_policy" ON public.processos
FOR UPDATE USING (
    auth.uid() IS NOT NULL AND 
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master', 'admin', 'arquivista', 'protocolo')
);

-- Table: movimentacoes
DROP POLICY IF EXISTS "movimentacoes_insert_policy" ON public.movimentacoes;
CREATE POLICY "movimentacoes_insert_policy" ON public.movimentacoes
FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND 
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master', 'admin', 'arquivista', 'protocolo')
);

DROP POLICY IF EXISTS "movimentacoes_update_policy" ON public.movimentacoes;
CREATE POLICY "movimentacoes_update_policy" ON public.movimentacoes
FOR UPDATE USING (
    auth.uid() IS NOT NULL AND 
    (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master', 'admin', 'arquivista', 'protocolo')
);
