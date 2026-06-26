DROP POLICY IF EXISTS processos_select ON public.processos;
CREATE POLICY processos_select ON public.processos
  FOR SELECT
  TO public
  USING (deleted_at IS NULL);