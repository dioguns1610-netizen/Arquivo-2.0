-- ============================================================
-- ETAPA 01.1 — Corrigir RLS permissivo em unidades_arquivo
-- ============================================================

-- Dropar policies permissivas que usam USING (true)
DROP POLICY IF EXISTS "unidades_arquivo_insert_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_update_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_delete_all" ON public.unidades_arquivo;

-- INSERT: apenas arquivista, admin, master
CREATE POLICY "unidades_arquivo_insert"
  ON public.unidades_arquivo
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(ARRAY['master','admin','arquivista']));

-- UPDATE: apenas arquivista, admin, master
CREATE POLICY "unidades_arquivo_update"
  ON public.unidades_arquivo
  FOR UPDATE TO authenticated
  USING (public.has_role(ARRAY['master','admin','arquivista']));

-- DELETE: apenas admin e master
CREATE POLICY "unidades_arquivo_delete"
  ON public.unidades_arquivo
  FOR DELETE TO authenticated
  USING (public.has_role(ARRAY['master','admin']));

-- ============================================================
-- ETAPA 01.2 — Corrigir protect_master_profile (sem email hardcoded)
-- ============================================================

-- Dropar policy com email hardcoded
DROP POLICY IF EXISTS "protect_master_profile" ON public.profiles;

-- Garantir trigger robusto de proteção de escalação de privilégios
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  -- Apenas master/admin podem alterar role ou is_active
  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.has_role(ARRAY['master','admin']) THEN
    RAISE EXCEPTION 'Sem permissão para alterar role ou status de usuário.';
  END IF;

  -- Apenas master pode alterar outro usuário com role master
  IF OLD.role = 'master' AND NOT public.has_role(ARRAY['master']) THEN
    RAISE EXCEPTION 'Apenas o Master pode alterar outro usuário Master.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_profile_priv_esc ON public.profiles;
CREATE TRIGGER trg_prevent_profile_priv_esc
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();
