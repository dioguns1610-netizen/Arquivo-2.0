DROP POLICY IF EXISTS caixas_all ON public.caixas;

CREATE POLICY caixas_select ON public.caixas
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY caixas_insert ON public.caixas
  FOR INSERT TO authenticated
  WITH CHECK (has_role(ARRAY['master','admin','arquivista','protocolo']));

CREATE POLICY caixas_update ON public.caixas
  FOR UPDATE TO authenticated
  USING (has_role(ARRAY['master','admin','arquivista','protocolo']));

CREATE POLICY caixas_delete ON public.caixas
  FOR DELETE TO authenticated
  USING (has_role(ARRAY['master','admin']));