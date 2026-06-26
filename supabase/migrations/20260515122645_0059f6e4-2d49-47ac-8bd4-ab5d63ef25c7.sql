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
