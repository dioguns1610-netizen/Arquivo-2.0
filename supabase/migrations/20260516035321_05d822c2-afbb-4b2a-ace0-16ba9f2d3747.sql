DROP POLICY IF EXISTS "unidades_arquivo_select_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_insert_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_update_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_delete_all" ON public.unidades_arquivo;

CREATE POLICY "unidades_arquivo_select_all" ON public.unidades_arquivo FOR SELECT USING (true);
CREATE POLICY "unidades_arquivo_insert_all" ON public.unidades_arquivo FOR INSERT WITH CHECK (true);
CREATE POLICY "unidades_arquivo_update_all" ON public.unidades_arquivo FOR UPDATE USING (true);
CREATE POLICY "unidades_arquivo_delete_all" ON public.unidades_arquivo FOR DELETE USING (true);
