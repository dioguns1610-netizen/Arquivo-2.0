DROP POLICY IF EXISTS processos_insert ON public.processos;
DROP POLICY IF EXISTS processos_update ON public.processos;
DROP POLICY IF EXISTS processos_delete ON public.processos;

CREATE POLICY "processos_insert_all" ON public.processos FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "processos_update_all" ON public.processos FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "processos_delete_all" ON public.processos FOR DELETE TO public USING (true);