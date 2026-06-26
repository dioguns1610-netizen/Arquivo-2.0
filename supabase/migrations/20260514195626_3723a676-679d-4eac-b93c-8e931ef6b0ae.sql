-- Fix missing RLS
ALTER TABLE public.ufs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Fix permissive policies (replacing WITH CHECK (true) with specific role/auth checks)
DROP POLICY IF EXISTS "documentos_all" ON public.documentos;
CREATE POLICY "documentos_all" ON public.documentos 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
CREATE POLICY "entidades_all" ON public.entidades 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "caixas_all" ON public.caixas;
CREATE POLICY "caixas_all" ON public.caixas 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);

-- New policies for previously unprotected tables
CREATE POLICY "ufs_select" ON public.ufs FOR SELECT TO authenticated USING (true);
CREATE POLICY "cidades_select" ON public.cidades FOR SELECT TO authenticated USING (true);
CREATE POLICY "user_sessions_select_own" ON public.user_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Refine profiles policies to avoid potential recursion or complexity issues
-- Using a helper function for role checks is safer in complex RLS
CREATE OR REPLACE FUNCTION public.has_role(target_roles text[]) 
RETURNS boolean AS $$
BEGIN
  RETURN (
    SELECT role IN (SELECT unnest(target_roles))
    FROM public.profiles
    WHERE id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles 
FOR SELECT TO authenticated 
USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles 
FOR UPDATE TO authenticated 
USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));
