DROP POLICY IF EXISTS movimentacoes_all ON public.movimentacoes;
DROP POLICY IF EXISTS movimentacoes_select ON public.movimentacoes;

CREATE POLICY movimentacoes_select_all ON public.movimentacoes FOR SELECT USING (true);
CREATE POLICY movimentacoes_insert_all ON public.movimentacoes FOR INSERT WITH CHECK (true);
CREATE POLICY movimentacoes_update_all ON public.movimentacoes FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY movimentacoes_delete_all ON public.movimentacoes FOR DELETE USING (true);