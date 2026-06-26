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
