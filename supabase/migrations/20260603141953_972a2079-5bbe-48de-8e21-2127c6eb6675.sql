REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.update_updated_at() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.update_location_code() FROM anon, public;

DROP POLICY IF EXISTS "unidades_arquivo_all" ON public.unidades_arquivo;
CREATE POLICY "unidades_arquivo_select" ON public.unidades_arquivo FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "unidades_arquivo_insert" ON public.unidades_arquivo FOR INSERT TO authenticated WITH CHECK (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
CREATE POLICY "unidades_arquivo_update" ON public.unidades_arquivo FOR UPDATE TO authenticated USING (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
CREATE POLICY "unidades_arquivo_delete" ON public.unidades_arquivo FOR DELETE TO authenticated USING (public.has_role(ARRAY['master','admin']));