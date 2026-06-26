DROP POLICY IF EXISTS caixas_all ON public.caixas;

CREATE POLICY "caixas_select_all" ON public.caixas FOR SELECT USING (true);
CREATE POLICY "caixas_insert_all" ON public.caixas FOR INSERT WITH CHECK (true);
CREATE POLICY "caixas_update_all" ON public.caixas FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "caixas_delete_all" ON public.caixas FOR DELETE USING (true);