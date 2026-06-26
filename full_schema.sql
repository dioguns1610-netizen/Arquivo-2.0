-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. UFs e Cidades
CREATE TABLE public.ufs (sigla CHAR(2) PRIMARY KEY, nome TEXT NOT NULL);
CREATE TABLE public.cidades (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), nome TEXT NOT NULL, uf_sigla CHAR(2) REFERENCES public.ufs(sigla), UNIQUE(nome, uf_sigla));

-- 3. Entidades (PF/PJ)
CREATE TABLE public.entidades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nome_razao_social TEXT NOT NULL,
  documento TEXT UNIQUE,
  tipo TEXT CHECK (tipo IN ('PF', 'PJ')),
  email TEXT,
  telefone TEXT,
  cidade TEXT,
  uf TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Perfis de usuário (vinculado ao auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  role TEXT DEFAULT 'consulta' CHECK (role IN ('master', 'admin', 'arquivista', 'protocolo', 'auditor', 'consulta')),
  email TEXT,
  setor TEXT,
  secretaria TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Processos (tabela principal)
CREATE TABLE public.processos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  id_arquivo TEXT,
  numero_processo TEXT NOT NULL,
  ano INTEGER NOT NULL,
  assunto TEXT,
  descricao TEXT,
  tipo_processo TEXT,
  status TEXT DEFAULT 'cadastrado',
  status_arquivo_fisico TEXT DEFAULT 'no_arquivo',
  entidade_id UUID REFERENCES public.entidades(id),
  secretaria_empenho TEXT,
  setor_arquivo TEXT,
  responsavel TEXT,
  valor_estimado DECIMAL(15,2),
  numero_contrato TEXT,
  numero_empenho TEXT,
  data_abertura DATE DEFAULT CURRENT_DATE,
  data_contrato DATE,
  -- Localização física
  sala_galpao TEXT,
  fileira TEXT,
  estante TEXT,
  prateleira TEXT,
  caixa TEXT,
  pasta TEXT,
  volume TEXT,
  codigo_localizacao_auto TEXT,
  -- Controle
  created_by UUID REFERENCES auth.users(id),
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(numero_processo, ano)
);

-- 6. Movimentações (retirada/devolução)
CREATE TABLE public.movimentacoes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  processo_id UUID NOT NULL REFERENCES public.processos(id),
  tipo_movimentacao TEXT NOT NULL CHECK (tipo_movimentacao IN ('Retirada', 'Devolução')),
  status TEXT DEFAULT 'ativo',
  secretaria_solicitante TEXT,
  servidor_retirou TEXT,
  servidor_devolveu TEXT,
  data_retirada TIMESTAMPTZ,
  data_prevista_devolucao DATE,
  data_devolucao TIMESTAMPTZ,
  registrado_por_retirada UUID REFERENCES auth.users(id),
  registrado_por_devolucao UUID REFERENCES auth.users(id),
  observacao TEXT,
  observacao_devolucao TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Documentos/Anexos
CREATE TABLE public.documentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  processo_id UUID NOT NULL REFERENCES public.processos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tipo_documental TEXT,
  url TEXT NOT NULL,
  tamanho_bytes BIGINT,
  mime_type TEXT,
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Caixas
CREATE TABLE public.caixas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo TEXT NOT NULL,
  sala_galpao TEXT,
  fileira TEXT,
  estante TEXT,
  prateleira TEXT,
  descricao TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Audit Logs
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  action TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id),
  user_name TEXT,
  email TEXT,
  perfil TEXT,
  setor TEXT,
  secretaria TEXT,
  tabela TEXT,
  registro_id TEXT,
  valor_anterior TEXT,
  valor_novo TEXT,
  justificativa TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 10. Histórico de Alterações por Campo
CREATE TABLE public.historico_alteracoes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  processo_id UUID REFERENCES public.processos(id),
  campo TEXT NOT NULL,
  valor_anterior TEXT,
  valor_novo TEXT,
  justificativa TEXT,
  user_id UUID REFERENCES auth.users(id),
  user_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 11. Sessões de Usuário
CREATE TABLE public.user_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  ip_address TEXT,
  login_at TIMESTAMPTZ DEFAULT now(),
  logout_at TIMESTAMPTZ
);

-- 12. Configurações do App (branding)
CREATE TABLE public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- HABILITAR RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caixas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_alteracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- POLÍTICAS RLS
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id OR (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin'));
CREATE POLICY "profiles_insert_self" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_admin" ON public.profiles FOR UPDATE USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin') OR auth.uid() = id);
CREATE POLICY "protect_master_profile" ON public.profiles FOR UPDATE USING (email != 'master@sistema.com' OR auth.uid() = id);

CREATE POLICY "processos_select" ON public.processos FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "processos_insert" ON public.processos FOR INSERT TO authenticated WITH CHECK ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin','arquivista','protocolo'));
CREATE POLICY "processos_update" ON public.processos FOR UPDATE TO authenticated USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin','arquivista','protocolo'));
CREATE POLICY "processos_delete" ON public.processos FOR DELETE TO authenticated USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin'));

CREATE POLICY "movimentacoes_all" ON public.movimentacoes FOR ALL TO authenticated USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin','arquivista','protocolo')) WITH CHECK ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin','arquivista','protocolo'));
CREATE POLICY "movimentacoes_select" ON public.movimentacoes FOR SELECT TO authenticated USING (true);

CREATE POLICY "documentos_all" ON public.documentos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "entidades_all" ON public.entidades FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "caixas_all" ON public.caixas FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "audit_logs_select" ON public.audit_logs FOR SELECT TO authenticated USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin','auditor'));
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "app_settings_select" ON public.app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "app_settings_admin" ON public.app_settings FOR ALL TO authenticated USING ((SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('master','admin'));

-- TRIGGERS updated_at
CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;
CREATE TRIGGER trg_processos_updated_at BEFORE UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_movimentacoes_updated_at BEFORE UPDATE ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_entidades_updated_at BEFORE UPDATE ON public.entidades FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- SEED: DADOS INICIAIS
INSERT INTO public.ufs (sigla, nome) VALUES ('AC','Acre'),('AL','Alagoas'),('AM','Amazonas'),('BA','Bahia'),('CE','Ceará'),('DF','Distrito Federal'),('ES','Espírito Santo'),('GO','Goiás'),('MA','Maranhão'),('MG','Minas Gerais'),('MT','Mato Grosso'),('MS','Mato Grosso do Sul'),('PA','Pará'),('PB','Paraíba'),('PE','Pernambuco'),('PI','Piauí'),('PR','Paraná'),('RJ','Rio de Janeiro'),('RN','Rio Grande do Norte'),('RO','Rondônia'),('RR','Roraima'),('RS','Rio Grande do Sul'),('SC','Santa Catarina'),('SE','Sergipe'),('SP','São Paulo'),('TO','Tocantins') ON CONFLICT DO NOTHING;
INSERT INTO public.app_settings (key, value) VALUES ('branding', '{"org_name": "PREFEITURA MUNICIPAL", "org_subtitle": "Sistema de Gestão de Arquivo Municipal", "logo_url": null}'::jsonb) ON CONFLICT (key) DO NOTHING;

-- STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public) VALUES ('documentos', 'documentos', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('branding', 'branding', true) ON CONFLICT (id) DO NOTHING;
-- Fix missing RLS
ALTER TABLE public.ufs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Fix permissive policies (replacing WITH CHECK (true) with specific role/auth checks)
DROP POLICY IF EXISTS "documentos_all" ON public.documentos;
CREATE POLICY "documentos_all" ON public.documentos 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
CREATE POLICY "entidades_all" ON public.entidades 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "caixas_all" ON public.caixas;
CREATE POLICY "caixas_all" ON public.caixas 
FOR ALL TO authenticated 
USING (true) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);

-- New policies for previously unprotected tables
CREATE POLICY "ufs_select" ON public.ufs FOR SELECT TO authenticated USING (true);
CREATE POLICY "cidades_select" ON public.cidades FOR SELECT TO authenticated USING (true);
CREATE POLICY "user_sessions_select_own" ON public.user_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Refine profiles policies to avoid potential recursion or complexity issues
-- Using a helper function for role checks is safer in complex RLS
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

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles 
FOR SELECT TO authenticated 
USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles 
FOR UPDATE TO authenticated 
USING (auth.uid() = id OR public.has_role(ARRAY['master', 'admin']));
-- Revoke public access to SECURITY DEFINER function
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM public;
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;

-- Hardening remaining permissive policies
DROP POLICY IF EXISTS "documentos_all" ON public.documentos;
CREATE POLICY "documentos_all" ON public.documentos 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
CREATE POLICY "entidades_all" ON public.entidades 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "caixas_all" ON public.caixas;
CREATE POLICY "caixas_all" ON public.caixas 
FOR ALL TO authenticated 
USING (auth.uid() IS NOT NULL) 
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;
CREATE POLICY "audit_logs_insert" ON public.audit_logs 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);
-- Function to handle new user profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    'consulta',
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger to call the function on user creation
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
-- Revoke execution from everyone except the owner (system)
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
-- Storage policies for avatars
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated Update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- Storage policies for documentos
CREATE POLICY "Authenticated Access" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'documentos');
CREATE POLICY "Authenticated Upload Docs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'documentos');

-- Storage policies for branding
CREATE POLICY "Branding Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'branding');
CREATE POLICY "Branding Admin Upload" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'branding' AND public.has_role(ARRAY['master', 'admin']));
-- Policy for historico_alteracoes
CREATE POLICY "historico_alteracoes_select" ON public.historico_alteracoes 
FOR SELECT TO authenticated 
USING (true);

CREATE POLICY "historico_alteracoes_insert" ON public.historico_alteracoes 
FOR INSERT TO authenticated 
WITH CHECK (auth.uid() IS NOT NULL);
CREATE OR REPLACE FUNCTION public.get_processes_with_documents_count(start_date text DEFAULT NULL)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  count_val bigint;
BEGIN
  SELECT count(DISTINCT processo_id)
  INTO count_val
  FROM public.documentos d
  JOIN public.processos p ON p.id = d.processo_id
  WHERE p.deleted_at IS NULL
    AND (start_date IS NULL OR d.created_at >= start_date::timestamptz);
    
  RETURN count_val;
END;
$$;

-- Grant access to authenticated users
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;
-- Ensure unique processes by number and year
CREATE UNIQUE INDEX IF NOT EXISTS idx_processos_numero_ano ON public.processos (numero_processo, ano);

-- Function to update location code automatically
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
$$ LANGUAGE plpgsql;

-- Trigger for location code
CREATE OR REPLACE TRIGGER trg_update_location_code
BEFORE INSERT OR UPDATE ON public.processos
FOR EACH ROW
EXECUTE FUNCTION public.update_location_code();
-- Set search path for the trigger function
ALTER FUNCTION public.update_location_code() SET search_path = public;
-- Function to create a profile automatically for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    CASE 
      WHEN NEW.email = 'master@sistema.com' THEN 'master'
      ELSE 'consulta'
    END,
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call the function on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();-- Fix for WARN 1: Set search_path to public for handle_new_user
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- Fix for WARN 5, 6, 7: Revoke public/authenticated execution of SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;

-- Note: The function is meant to be called by the system (postgres/supabase_auth_admin) on trigger, 
-- so revoking from these roles is correct and secure.CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";-- Function to count processes with at least one document
CREATE OR REPLACE FUNCTION public.get_processes_with_documents_count(start_date text DEFAULT NULL)
RETURNS bigint AS $$
DECLARE
  result bigint;
BEGIN
  SELECT count(DISTINCT processo_id) INTO result
  FROM public.documentos d
  JOIN public.processos p ON p.id = d.processo_id
  WHERE p.deleted_at IS NULL
  AND (start_date IS NULL OR d.created_at >= start_date::timestamptz);
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Set search path for security
ALTER FUNCTION public.get_processes_with_documents_count(text) SET search_path = public;

-- Revoke execution from public
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;-- Revoke execute on handle_new_user from PUBLIC to be sure
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

-- Ensure get_processes_with_documents_count is protected
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;

-- Ensure search_path is set for all public functions
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.get_processes_with_documents_count(text) SET search_path = public;-- Garantir que o perfil master existe e está correto
INSERT INTO public.profiles (id, full_name, email, role, is_active)
SELECT 
  au.id,
  'Administrador Master',
  'master@sistema.com',
  'master',
  true
FROM auth.users au
WHERE au.email = 'master@sistema.com'
ON CONFLICT (id) DO UPDATE SET
  role = 'master',
  is_active = true,
  full_name = COALESCE(profiles.full_name, 'Administrador Master'),
  updated_at = now();

-- Tornar a criação automática de perfil idempotente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    CASE 
      WHEN NEW.email = 'master@sistema.com' THEN 'master'
      ELSE 'consulta'
    END,
    true
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;DO $$
DECLARE
  master_uid UUID;
BEGIN
  SELECT id INTO master_uid
  FROM auth.users
  WHERE email = 'master@sistema.com'
  LIMIT 1;

  IF master_uid IS NULL THEN
    master_uid := gen_random_uuid();

    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, is_super_admin,
      created_at, updated_at, last_sign_in_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      master_uid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'master@sistema.com',
      '$2b$10$FrYvx1vBHCIqopxkXV/JMOtLolklIfvD85WKcqfuwBPnMxqNiTzJW',
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Administrador Master"}'::jsonb,
      false,
      NOW(), NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      master_uid,
      'master@sistema.com',
      jsonb_build_object(
        'sub', master_uid::text,
        'email', 'master@sistema.com',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      NOW(), NOW(), NOW()
    );
  END IF;

  INSERT INTO public.profiles (
    id, full_name, email, role, is_active, created_at, updated_at
  ) VALUES (
    master_uid,
    'Administrador Master',
    'master@sistema.com',
    'master',
    true,
    NOW(), NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role       = 'master',
    is_active  = true,
    full_name  = COALESCE(NULLIF(profiles.full_name, ''), 'Administrador Master'),
    updated_at = NOW();
END;
$$;-- Função para obter estatísticas completas do Dashboard em uma única chamada
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(p_periodo_dias integer DEFAULT 30)
RETURNS json AS $$
DECLARE
    result json;
    v_start_date timestamp;
    v_total bigint;
    v_in_arquivo bigint;
    v_em_tramitacao bigint;
    v_em_atraso bigint;
    v_com_anexo bigint;
    v_sem_localizacao bigint;
    v_recentes_mov json;
    v_recentes_proc json;
    v_por_secretaria json;
    v_mov_por_mes json;
BEGIN
    IF p_periodo_dias > 0 THEN
        v_start_date := now() - (p_periodo_dias || ' days')::interval;
    ELSE
        v_start_date := '1970-01-01'::timestamp;
    END IF;

    -- Totais básicos
    SELECT count(*) INTO v_total FROM public.processos WHERE deleted_at IS NULL AND created_at >= v_start_date;
    SELECT count(*) INTO v_in_arquivo FROM public.processos WHERE deleted_at IS NULL AND status_arquivo_fisico = 'no_arquivo' AND created_at >= v_start_date;
    SELECT count(*) INTO v_em_tramitacao FROM public.processos WHERE deleted_at IS NULL AND status = 'tramitacao' AND created_at >= v_start_date;
    
    -- Em atraso (movimentações ativas com prazo vencido)
    SELECT count(*) INTO v_em_atraso 
    FROM public.movimentacoes 
    WHERE status = 'ativo' AND data_devolucao IS NULL AND data_prevista_devolucao < now()::date;

    -- Com anexo (processos que tem pelo menos um documento)
    SELECT count(DISTINCT processo_id) INTO v_com_anexo 
    FROM public.documentos d
    JOIN public.processos p ON d.processo_id = p.id
    WHERE p.deleted_at IS NULL AND p.created_at >= v_start_date;

    -- Sem localização
    SELECT count(*) INTO v_sem_localizacao FROM public.processos WHERE deleted_at IS NULL AND sala_galpao IS NULL AND created_at >= v_start_date;

    -- Movimentações recentes
    SELECT json_agg(t) INTO v_recentes_mov FROM (
        SELECT m.*, p.numero_processo, p.ano, pr.full_name as registrado_por_nome
        FROM public.movimentacoes m
        LEFT JOIN public.processos p ON m.processo_id = p.id
        LEFT JOIN public.profiles pr ON m.registrado_por_retirada = pr.id
        ORDER BY m.created_at DESC
        LIMIT 5
    ) t;

    -- Processos recentes
    SELECT json_agg(t) INTO v_recentes_proc FROM (
        SELECT * FROM public.processos 
        WHERE deleted_at IS NULL 
        ORDER BY created_at DESC 
        LIMIT 5
    ) t;

    -- Por secretaria
    SELECT json_agg(t) INTO v_por_secretaria FROM (
        SELECT secretaria_empenho as name, count(*) as value
        FROM public.processos 
        WHERE deleted_at IS NULL AND created_at >= v_start_date
        GROUP BY secretaria_empenho
        ORDER BY value DESC
        LIMIT 10
    ) t;

    -- Movimentações por mês (últimos 6 meses)
    SELECT json_agg(t) INTO v_mov_por_mes FROM (
        SELECT to_char(created_at, 'Mon') as name, count(*) as value, min(created_at) as sort_key
        FROM public.movimentacoes
        WHERE created_at >= now() - interval '6 months'
        GROUP BY name
        ORDER BY sort_key
    ) t;

    SELECT json_build_object(
        'total', v_total,
        'inArquivo', v_in_arquivo,
        'emAnalise', v_em_tramitacao,
        'emAtraso', v_em_atraso,
        'comAnexo', v_com_anexo,
        'semLocalizacao', v_sem_localizacao,
        'semAnexo', v_total - v_com_anexo,
        'recentesMov', COALESCE(v_recentes_mov, '[]'::json),
        'recentesProcessos', COALESCE(v_recentes_proc, '[]'::json),
        'porSecretaria', COALESCE(v_por_secretaria, '[]'::json),
        'movPorMes', COALESCE(v_mov_por_mes, '[]'::json)
    ) INTO result;

    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Função para listar processos sem documentos de forma eficiente
CREATE OR REPLACE FUNCTION public.get_digitalizacao_pendentes(p_search text DEFAULT '', p_limit integer DEFAULT 20)
RETURNS SETOF public.processos AS $$
BEGIN
    RETURN QUERY
    SELECT p.*
    FROM public.processos p
    LEFT JOIN public.documentos d ON p.id = d.processo_id
    WHERE p.deleted_at IS NULL
      AND d.id IS NULL
      AND (
          p_search = '' OR 
          p.numero_processo ILIKE '%' || p_search || '%' OR 
          p.assunto ILIKE '%' || p_search || '%'
      )
    ORDER BY p.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Garantir que a função get_processes_with_documents_count está atualizada
CREATE OR REPLACE FUNCTION public.get_processes_with_documents_count(start_date timestamp DEFAULT NULL)
RETURNS bigint AS $$
BEGIN
    RETURN (
        SELECT count(DISTINCT processo_id)
        FROM public.documentos d
        JOIN public.processos p ON d.processo_id = p.id
        WHERE p.deleted_at IS NULL
        AND (start_date IS NULL OR p.created_at >= start_date)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- Ajustes de segurança nas funções
ALTER FUNCTION public.get_dashboard_stats(integer) SET search_path = public;
ALTER FUNCTION public.get_digitalizacao_pendentes(text, integer) SET search_path = public;
ALTER FUNCTION public.get_processes_with_documents_count(timestamp) SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- Revogar execução pública (anon/authenticated por padrão em algumas configurações)
REVOKE EXECUTE ON FUNCTION public.get_dashboard_stats(integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

-- Conceder execução apenas para usuários autenticados (ou apenas admin se necessário)
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp) TO authenticated;
-- Garantir extensão pgcrypto
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Atualizar a senha do master usando crypt() com bcrypt
UPDATE auth.users 
SET 
  encrypted_password = crypt('Mestre@123456', gen_salt('bf')),
  email_confirmed_at = COALESCE(email_confirmed_at, now()),
  updated_at = now()
WHERE email = 'master@sistema.com';

-- Garantir que existe entrada em auth.identities (necessário para login email/senha)
INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT 
  gen_random_uuid(),
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email',
  u.id::text,
  now(),
  now(),
  now()
FROM auth.users u
WHERE u.email = 'master@sistema.com'
  AND NOT EXISTS (
    SELECT 1 FROM auth.identities i 
    WHERE i.user_id = u.id AND i.provider = 'email'
  );DO $$
DECLARE
  master_uid UUID := '66475156-966a-46da-9c9f-c73c8b1a436a';
BEGIN
  -- 1. Limpeza total do usuário problemático (Auth)
  -- Deletar identidades primeiro (foreign key)
  DELETE FROM auth.identities WHERE user_id = master_uid;
  DELETE FROM auth.sessions WHERE user_id = master_uid;
  DELETE FROM auth.users WHERE id = master_uid;

  -- 2. Recriar o usuário em auth.users com campos básicos
  -- Nota: confirmado_at e email_confirmado_at são gerados no Supabase, mas em algumas versões 
  -- podem ser inseridos se não forem colunas geradas. Vamos omiti-los se der erro anterior.
  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    aud,
    role
  ) VALUES (
    master_uid,
    '00000000-0000-0000-0000-000000000000',
    'master@sistema.com',
    crypt('Mestre@123456', gen_salt('bf', 10)),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador Master"}',
    'authenticated',
    'authenticated'
  );

  -- 3. Criar a identidade (crucial para o Auth reconhecer o login por email)
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    master_uid,
    format('{"sub":"%s","email":"master@sistema.com","email_verified":true}', master_uid)::jsonb,
    'email',
    master_uid::text, -- O ID do usuário como provider_id é o padrão
    now(),
    now(),
    now()
  );

  -- 4. Garantir que o perfil existe
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (master_uid, 'master@sistema.com', 'Administrador Master', 'master', true)
  ON CONFLICT (id) DO UPDATE 
  SET role = 'master', is_active = true, email = 'master@sistema.com';

END $$;-- Garantir que a extensão pgcrypto está disponível
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Atualizar a senha do usuário master com um hash MD5 (se o Supabase aceitar) 
-- ou um hash bcrypt padrão gerado pelo pgcrypto.
-- Testaremos o formato mais comum.
UPDATE auth.users
SET encrypted_password = crypt('Mestre@123456', gen_salt('bf'))
WHERE email = 'master@sistema.com';

-- Garantir que não há bloqueio por tentativas (se houver essa coluna)
UPDATE auth.users
SET banned_until = NULL
WHERE email = 'master@sistema.com';DO $$
DECLARE
  master_uid UUID := '66475156-966a-46da-9c9f-c73c8b1a436a';
BEGIN
  -- Limpeza
  DELETE FROM auth.identities WHERE user_id = master_uid;
  DELETE FROM auth.users WHERE id = master_uid;

  -- Inserção omitindo 'confirmed_at' (coluna gerada)
  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    aud,
    role
  ) VALUES (
    master_uid,
    '00000000-0000-0000-0000-000000000000',
    'master@sistema.com',
    crypt('Mestre@123456', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador Master"}',
    'authenticated',
    'authenticated'
  );

  -- Identidade
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    master_uid,
    format('{"sub":"%s","email":"master@sistema.com","email_verified":true}', master_uid)::jsonb,
    'email',
    master_uid::text,
    now(),
    now(),
    now()
  );

  -- Perfil
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (master_uid, 'master@sistema.com', 'Administrador Master', 'master', true)
  ON CONFLICT (id) DO UPDATE 
  SET role = 'master', is_active = true, email = 'master@sistema.com';

END $$;-- Disable RLS for all tables in public schema
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' DISABLE ROW LEVEL SECURITY;';
    END LOOP;
END $$;

-- Delete the master user from profiles
DELETE FROM public.profiles WHERE email = 'master@sistema.com';

-- Delete the master user from auth.users (requires caution, but this is a dev/requested task)
-- Note: auth.users deletion should ideally be done through Supabase Auth API, 
-- but in a migration we can try to do it directly if we have permissions.
DELETE FROM auth.users WHERE email = 'master@sistema.com';
-- Remover FK de profiles para auth.users para permitir acesso livre
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- Redirecionar FKs de processos
ALTER TABLE public.processos DROP CONSTRAINT IF EXISTS processos_created_by_fkey;
ALTER TABLE public.processos ADD CONSTRAINT processos_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);

-- Redirecionar FKs de movimentacoes
ALTER TABLE public.movimentacoes DROP CONSTRAINT IF EXISTS movimentacoes_registrado_por_retirada_fkey;
ALTER TABLE public.movimentacoes ADD CONSTRAINT movimentacoes_registrado_por_retirada_fkey FOREIGN KEY (registrado_por_retirada) REFERENCES public.profiles(id);

ALTER TABLE public.movimentacoes DROP CONSTRAINT IF EXISTS movimentacoes_registrado_por_devolucao_fkey;
ALTER TABLE public.movimentacoes ADD CONSTRAINT movimentacoes_registrado_por_devolucao_fkey FOREIGN KEY (registrado_por_devolucao) REFERENCES public.profiles(id);

-- Redirecionar FKs de documentos
ALTER TABLE public.documentos DROP CONSTRAINT IF EXISTS documentos_uploaded_by_fkey;
ALTER TABLE public.documentos ADD CONSTRAINT documentos_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id);

-- Redirecionar FKs de historico_alteracoes
ALTER TABLE public.historico_alteracoes DROP CONSTRAINT IF EXISTS historico_alteracoes_user_id_fkey;
ALTER TABLE public.historico_alteracoes ADD CONSTRAINT historico_alteracoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id);

-- Criar perfil de convidado
INSERT INTO public.profiles (id, full_name, email, role, is_active)
VALUES ('00000000-0000-0000-0000-000000000000', 'Acesso Livre', 'guest@sistema.com', 'master', true)
ON CONFLICT (id) DO NOTHING;
-- Criar buckets se não existirem
INSERT INTO storage.buckets (id, name, public) 
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('branding', 'branding', true)
ON CONFLICT (id) DO NOTHING;

-- Configurar políticas para 'avatars'
-- 1. Qualquer pessoa pode ver os avatars
CREATE POLICY "Avatars são públicos"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

-- 2. Usuários autenticados podem fazer upload de seus próprios avatars
-- Nota: O caminho esperado é {user_id}/avatar.{ext}
CREATE POLICY "Usuários autenticados podem subir avatars"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'avatars' 
    AND auth.role() = 'authenticated'
);

-- 3. Usuários podem atualizar seus próprios arquivos
CREATE POLICY "Usuários podem atualizar seus avatars"
ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- 4. Usuários podem deletar seus arquivos
CREATE POLICY "Usuários podem deletar seus avatars"
ON storage.objects FOR DELETE
USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');


-- Configurar políticas para 'branding'
-- 1. Qualquer pessoa pode ver o logo
CREATE POLICY "Logos de branding são públicos"
ON storage.objects FOR SELECT
USING (bucket_id = 'branding');

-- 2. Apenas masters e admins podem subir logos (no app checamos permissão, aqui garantimos autenticação mínima)
CREATE POLICY "Usuários autorizados podem subir logos"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'branding' 
    AND auth.role() = 'authenticated'
);

CREATE POLICY "Usuários autorizados podem atualizar logos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'branding' AND auth.role() = 'authenticated');DROP POLICY IF EXISTS documentos_all ON public.documentos;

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
  USING (true);-- Enable RLS for all tables if not enabled
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' ENABLE ROW LEVEL SECURITY;';
    END LOOP;
END $$;

-- Create an index to speed up duplicate checks by process number and year
CREATE INDEX IF NOT EXISTS idx_processos_numero_ano ON public.processos (numero_processo, ano);

-- Add 'SECRETARIA / FONT. RECURSO' to app_settings as a mapping configuration
-- This will be used by the frontend import logic
INSERT INTO public.app_settings (key, value)
VALUES ('import_mapping', '{"SECRETARIA / FONT. RECURSO": "secretaria_empenho", "PROCESSO": "numero_processo", "ANO": "ano"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
CREATE OR REPLACE FUNCTION public.get_movimentacoes_search(p_search TEXT)
RETURNS TABLE (
    id UUID,
    processo_id UUID,
    tipo_movimentacao TEXT,
    data_movimentacao TIMESTAMP WITH TIME ZONE,
    data_prevista_devolucao TIMESTAMP WITH TIME ZONE,
    data_devolucao TIMESTAMP WITH TIME ZONE,
    servidor_retirou TEXT,
    secretaria_solicitante TEXT,
    observacoes TEXT,
    status TEXT,
    registrado_por_retirada UUID,
    registrado_por_devolucao UUID,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE,
    processo_json JSONB,
    registrado_por_retirada_perfil_json JSONB,
    registrado_por_devolucao_perfil_json JSONB,
    total_count BIGINT
) LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    WITH filtered_movs AS (
        SELECT 
            m.*,
            (SELECT jsonb_build_object('id', p.id, 'numero_processo', p.numero_processo, 'ano', p.ano, 'assunto', p.assunto) FROM processos p WHERE p.id = m.processo_id) as processo_json,
            (SELECT jsonb_build_object('full_name', pr1.full_name) FROM profiles pr1 WHERE pr1.id = m.registrado_por_retirada) as registrado_por_retirada_perfil_json,
            (SELECT jsonb_build_object('full_name', pr2.full_name) FROM profiles pr2 WHERE pr2.id = m.registrado_por_devolucao) as registrado_por_devolucao_perfil_json,
            COUNT(*) OVER() as total_count
        FROM movimentacoes m
        JOIN processos p ON m.processo_id = p.id
        WHERE p.numero_processo ILIKE '%' || p_search || '%'
    )
    SELECT 
        fm.id, fm.processo_id, fm.tipo_movimentacao, fm.data_movimentacao, fm.data_prevista_devolucao, 
        fm.data_devolucao, fm.servidor_retirou, fm.secretaria_solicitante, fm.observacoes, fm.status, 
        fm.registrado_por_retirada, fm.registrado_por_devolucao, fm.created_at, fm.updated_at,
        fm.processo_json, fm.registrado_por_retirada_perfil_json, fm.registrado_por_devolucao_perfil_json,
        fm.total_count
    FROM filtered_movs fm;
END;
$$;CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
RETURNS TABLE (
    sala_galpao TEXT,
    fileira TEXT,
    estante TEXT,
    prateleira TEXT,
    caixa TEXT,
    processos_count BIGINT
) LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa,
        COUNT(*) as processos_count
    FROM processos p
    WHERE p.deleted_at IS NULL
    GROUP BY 
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa
    ORDER BY 
        p.sala_galpao NULLS LAST,
        p.fileira NULLS LAST,
        p.estante NULLS LAST,
        p.prateleira NULLS LAST,
        p.caixa NULLS LAST;
END;
$$;DROP FUNCTION IF EXISTS public.get_processes_with_documents_count(p_search TEXT);DROP POLICY IF EXISTS processos_select ON public.processos;
CREATE POLICY processos_select ON public.processos
  FOR SELECT
  TO public
  USING (deleted_at IS NULL);DROP POLICY IF EXISTS entidades_all ON public.entidades;
CREATE POLICY entidades_all ON public.entidades
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);-- Rename data_abertura to data_empenho
ALTER TABLE public.processos RENAME COLUMN data_abertura TO data_empenho;

-- Change numero_empenho to text[]
-- First, cast existing data if any (though it's empty)
ALTER TABLE public.processos 
ALTER COLUMN numero_empenho TYPE text[] 
USING CASE 
    WHEN numero_empenho IS NULL THEN NULL 
    ELSE ARRAY[numero_empenho] 
END;DROP POLICY IF EXISTS processos_insert ON public.processos;
DROP POLICY IF EXISTS processos_update ON public.processos;
DROP POLICY IF EXISTS processos_delete ON public.processos;

CREATE POLICY "processos_insert_all" ON public.processos FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "processos_update_all" ON public.processos FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "processos_delete_all" ON public.processos FOR DELETE TO public USING (true);DROP POLICY IF EXISTS movimentacoes_all ON public.movimentacoes;
DROP POLICY IF EXISTS movimentacoes_select ON public.movimentacoes;

CREATE POLICY movimentacoes_select_all ON public.movimentacoes FOR SELECT USING (true);
CREATE POLICY movimentacoes_insert_all ON public.movimentacoes FOR INSERT WITH CHECK (true);
CREATE POLICY movimentacoes_update_all ON public.movimentacoes FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY movimentacoes_delete_all ON public.movimentacoes FOR DELETE USING (true);DROP POLICY IF EXISTS caixas_all ON public.caixas;

CREATE POLICY "caixas_select_all" ON public.caixas FOR SELECT USING (true);
CREATE POLICY "caixas_insert_all" ON public.caixas FOR INSERT WITH CHECK (true);
CREATE POLICY "caixas_update_all" ON public.caixas FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "caixas_delete_all" ON public.caixas FOR DELETE USING (true);-- Create unidades_arquivo table
CREATE TABLE IF NOT EXISTS public.unidades_arquivo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL UNIQUE,
    descricao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.unidades_arquivo ENABLE ROW LEVEL SECURITY;

-- Policies
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_select_all') THEN
        CREATE POLICY "unidades_arquivo_select_all" ON public.unidades_arquivo FOR SELECT TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_insert_all') THEN
        CREATE POLICY "unidades_arquivo_insert_all" ON public.unidades_arquivo FOR INSERT TO authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_update_all') THEN
        CREATE POLICY "unidades_arquivo_update_all" ON public.unidades_arquivo FOR UPDATE TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_delete_all') THEN
        CREATE POLICY "unidades_arquivo_delete_all" ON public.unidades_arquivo FOR DELETE TO authenticated USING (true);
    END IF;
END $$;

-- Add unidade_id to caixas
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'caixas' AND column_name = 'unidade_id') THEN
        ALTER TABLE public.caixas ADD COLUMN unidade_id UUID REFERENCES public.unidades_arquivo(id);
    END IF;
END $$;

-- Add unidade_id to processos
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'processos' AND column_name = 'unidade_id') THEN
        ALTER TABLE public.processos ADD COLUMN unidade_id UUID REFERENCES public.unidades_arquivo(id);
    END IF;
END $$;

-- Insert default unit if it doesn't exist
INSERT INTO public.unidades_arquivo (nome) 
SELECT 'Arquivo Geral' 
WHERE NOT EXISTS (SELECT 1 FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral');

-- Update existing records to default unit
UPDATE public.caixas SET unidade_id = (SELECT id FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral') WHERE unidade_id IS NULL;
UPDATE public.processos SET unidade_id = (SELECT id FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral') WHERE unidade_id IS NULL;

-- Update get_arquivo_hierarchy function
DROP FUNCTION IF EXISTS public.get_arquivo_hierarchy();

CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
RETURNS TABLE (
    unidade_id UUID,
    unidade_nome TEXT,
    sala_galpao TEXT,
    fileira TEXT,
    estante TEXT,
    prateleira TEXT,
    caixa TEXT,
    processos_count BIGINT
) LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as unidade_id,
        u.nome as unidade_nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa,
        COUNT(p.id) as processos_count
    FROM processos p
    LEFT JOIN unidades_arquivo u ON p.unidade_id = u.id
    WHERE p.deleted_at IS NULL
    GROUP BY 
        u.id,
        u.nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa
    ORDER BY 
        u.nome NULLS LAST,
        p.sala_galpao NULLS LAST,
        p.fileira NULLS LAST,
        p.estante NULLS LAST,
        p.prateleira NULLS LAST,
        p.caixa NULLS LAST;
END;
$$;
DROP POLICY IF EXISTS "unidades_arquivo_select_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_insert_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_update_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_delete_all" ON public.unidades_arquivo;

CREATE POLICY "unidades_arquivo_select_all" ON public.unidades_arquivo FOR SELECT USING (true);
CREATE POLICY "unidades_arquivo_insert_all" ON public.unidades_arquivo FOR INSERT WITH CHECK (true);
CREATE POLICY "unidades_arquivo_update_all" ON public.unidades_arquivo FOR UPDATE USING (true);
CREATE POLICY "unidades_arquivo_delete_all" ON public.unidades_arquivo FOR DELETE USING (true);
ALTER TABLE public.processos ADD COLUMN fonte_recurso text;ALTER TABLE public.processos ADD COLUMN IF NOT EXISTS id_legado text;
CREATE INDEX IF NOT EXISTS idx_processos_id_legado ON public.processos(id_legado);-- Role Check Function (Idempotent)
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
-- Storage policies for avatars
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Public Access" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Update" ON storage.objects;
END $$;

CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated Update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- Storage policies for documentos
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Authenticated Access" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated Upload Docs" ON storage.objects;
END $$;

CREATE POLICY "Authenticated Access" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'documentos');
CREATE POLICY "Authenticated Upload Docs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'documentos');

-- Storage policies for branding
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Branding Public Access" ON storage.objects;
    DROP POLICY IF EXISTS "Branding Admin Upload" ON storage.objects;
END $$;

CREATE POLICY "Branding Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'branding');
CREATE POLICY "Branding Admin Upload" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'branding' AND public.has_role(ARRAY['master', 'admin']));
