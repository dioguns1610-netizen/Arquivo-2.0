-- Role Check Function (Idempotent)
CREATE OR REPLACE FUNCTION public.has_role(target_roles text[]) 
RETURNS boolean AS $$
BEGIN
  RETURN (
    SELECT role IN (SELECT unnest(target_roles))
    FROM public.profiles
    WHERE id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;

-- Ensure all tables exist (should have been created by previous partially successful run)
-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- POLÍTICAS RLS (Using DO block for idempotency)
DO $$ 
BEGIN
    -- DROP EXISTING
    DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
    DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
    DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
    
    DROP POLICY IF EXISTS "processos_select" ON public.processos;
    DROP POLICY IF EXISTS "processos_insert" ON public.processos;
    DROP POLICY IF EXISTS "processos_update" ON public.processos;
    DROP POLICY IF EXISTS "processos_delete" ON public.processos;
    
    DROP POLICY IF EXISTS "movimentacoes_select" ON public.movimentacoes;
    DROP POLICY IF EXISTS "movimentacoes_all" ON public.movimentacoes;
    
    DROP POLICY IF EXISTS "documentos_all" ON public.documentos;
    DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
    DROP POLICY IF EXISTS "caixas_all" ON public.caixas;
    DROP POLICY IF EXISTS "unidades_arquivo_all" ON public.unidades_arquivo;
    
    DROP POLICY IF EXISTS "audit_logs_select" ON public.audit_logs;
    DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
    
    DROP POLICY IF EXISTS "app_settings_select" ON public.app_settings;
    DROP POLICY IF EXISTS "app_settings_admin" ON public.app_settings;
    
    DROP POLICY IF EXISTS "ufs_select" ON public.ufs;
    DROP POLICY IF EXISTS "cidades_select" ON public.cidades;
    DROP POLICY IF EXISTS "user_sessions_select_own" ON public.user_sessions;
    DROP POLICY IF EXISTS "historico_alteracoes_select" ON public.historico_alteracoes;
    DROP POLICY IF EXISTS "historico_alteracoes_insert" ON public.historico_alteracoes;

    -- CREATE NEW
    CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));
    CREATE POLICY "profiles_insert_self" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
    CREATE POLICY "profiles_update_admin" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));

    CREATE POLICY "processos_select" ON public.processos FOR SELECT TO authenticated USING (deleted_at IS NULL);
    CREATE POLICY "processos_insert" ON public.processos FOR INSERT TO authenticated WITH CHECK (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
    CREATE POLICY "processos_update" ON public.processos FOR UPDATE TO authenticated USING (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
    CREATE POLICY "processos_delete" ON public.processos FOR DELETE TO authenticated USING (public.has_role(ARRAY['master','admin']));

    CREATE POLICY "movimentacoes_select" ON public.movimentacoes FOR SELECT TO authenticated USING (true);
    CREATE POLICY "movimentacoes_all" ON public.movimentacoes FOR ALL TO authenticated USING (public.has_role(ARRAY['master','admin','arquivista','protocolo']));

    CREATE POLICY "documentos_all" ON public.documentos FOR ALL TO authenticated USING (true) WITH CHECK (auth.uid() IS NOT NULL);
    CREATE POLICY "entidades_all" ON public.entidades FOR ALL TO authenticated USING (true) WITH CHECK (auth.uid() IS NOT NULL);
    CREATE POLICY "caixas_all" ON public.caixas FOR ALL TO authenticated USING (true) WITH CHECK (auth.uid() IS NOT NULL);
    CREATE POLICY "unidades_arquivo_all" ON public.unidades_arquivo FOR ALL TO authenticated USING (true) WITH CHECK (auth.uid() IS NOT NULL);

    CREATE POLICY "audit_logs_select" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(ARRAY['master','admin','auditor']));
    CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

    CREATE POLICY "app_settings_select" ON public.app_settings FOR SELECT TO authenticated USING (true);
    CREATE POLICY "app_settings_admin" ON public.app_settings FOR ALL TO authenticated USING (public.has_role(ARRAY['master','admin']));

    CREATE POLICY "ufs_select" ON public.ufs FOR SELECT TO authenticated USING (true);
    CREATE POLICY "cidades_select" ON public.cidades FOR SELECT TO authenticated USING (true);
    CREATE POLICY "user_sessions_select_own" ON public.user_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
    CREATE POLICY "historico_alteracoes_select" ON public.historico_alteracoes FOR SELECT TO authenticated USING (true);
    CREATE POLICY "historico_alteracoes_insert" ON public.historico_alteracoes FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
END $$;

-- TRIGGERS (Idempotent)
CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_processos_updated_at ON public.processos;
CREATE TRIGGER trg_processos_updated_at BEFORE UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_movimentacoes_updated_at ON public.movimentacoes;
CREATE TRIGGER trg_movimentacoes_updated_at BEFORE UPDATE ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_entidades_updated_at ON public.entidades;
CREATE TRIGGER trg_entidades_updated_at BEFORE UPDATE ON public.entidades FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Location Auto Code Trigger
CREATE OR REPLACE FUNCTION public.update_location_code()
RETURNS TRIGGER AS $$
BEGIN
  NEW.codigo_localizacao_auto = CONCAT_WS('-', 
    NULLIF(TRIM(NEW.sala_galpao), ''),
    NULLIF(TRIM(NEW.fileira), ''),
    NULLIF(TRIM(NEW.estante), ''),
    NULLIF(TRIM(NEW.prateleira), ''),
    NULLIF(TRIM(NEW.caixa), '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_update_location_code ON public.processos;
CREATE TRIGGER trg_update_location_code BEFORE INSERT OR UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION public.update_location_code();

-- Auth Trigger for Profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    CASE 
      WHEN NEW.email = 'adm@mestre.com' OR NEW.email = 'master@sistema.com' THEN 'master'
      ELSE 'consulta'
    END,
    true
  )
  ON CONFLICT (id) DO UPDATE 
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- STORAGE BUCKETS (Must be public=true based on schema)
-- Note: Buckets are handled by storage tool, but we can ensure they are allowed in storage.buckets table
-- For now, relying on the user to approve bucket creation if not already there, 
-- or we can use the storage tools in next step.
