-- Revoke public access to SECURITY DEFINER function
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;

-- Hardening remaining permissive policies
DROP POLICY IF EXISTS "documentos_all" ON public.documentos;
CREATE POLICY "documentos_all" ON public.documentos 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
CREATE POLICY "entidades_all" ON public.entidades 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "caixas_all" ON public.caixas;
CREATE POLICY "caixas_all" ON public.caixas 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);
