-- Policy for historico_alteracoes
CREATE POLICY "historico_alteracoes_select" ON public.historico_alteracoes 
FOR SELECT TO authenticated 
USING (true);

CREATE POLICY "historico_alteracoes_insert" ON public.historico_alteracoes 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);
