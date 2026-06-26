CREATE OR REPLACE FUNCTION public.has_role(target_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = ANY (target_roles)
  );
$function$;

-- Remove regras de acesso duplicadas/conflitantes
DROP POLICY IF EXISTS processos_insert_policy ON public.processos;
DROP POLICY IF EXISTS processos_update_policy ON public.processos;

-- Garante WITH CHECK explícito na atualização (soft delete depende disso)
DROP POLICY IF EXISTS processos_update ON public.processos;
CREATE POLICY processos_update ON public.processos
  FOR UPDATE
  TO authenticated
  USING (public.has_role(ARRAY['master','admin','arquivista','protocolo']))
  WITH CHECK (public.has_role(ARRAY['master','admin','arquivista','protocolo']));