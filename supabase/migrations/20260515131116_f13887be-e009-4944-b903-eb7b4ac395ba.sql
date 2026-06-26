DROP POLICY IF EXISTS documentos_all ON public.documentos;

CREATE POLICY "documentos_select_all"
  ON public.documentos FOR SELECT
  USING (true);

CREATE POLICY "documentos_insert_all"
  ON public.documentos FOR INSERT
  WITH CHECK (true);

CREATE POLICY "documentos_update_all"
  ON public.documentos FOR UPDATE
  USING (true)
  WITH CHECK (true);

CREATE POLICY "documentos_delete_all"
  ON public.documentos FOR DELETE
  USING (true);