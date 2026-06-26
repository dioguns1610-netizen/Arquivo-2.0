DROP POLICY IF EXISTS entidades_all ON public.entidades;
CREATE POLICY entidades_all ON public.entidades
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);