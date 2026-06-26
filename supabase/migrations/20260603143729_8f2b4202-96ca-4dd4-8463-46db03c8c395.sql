-- 1. Trigger para criação automática de perfil
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    CASE WHEN NEW.email = 'adm@mestre.com' THEN 'master' ELSE 'consulta' END,
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
-- CREATE TRIGGER on_auth_user_created
--   AFTER INSERT ON auth.users
--   FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Índices de performance
CREATE INDEX IF NOT EXISTS idx_processos_deleted_at ON public.processos (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_processos_status ON public.processos (status);
CREATE INDEX IF NOT EXISTS idx_processos_entidade_id ON public.processos (entidade_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_processo_id ON public.movimentacoes (processo_id);

-- 3. Função de Log de Alterações Automático
CREATE OR REPLACE FUNCTION public.track_process_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'UPDATE') THEN
        INSERT INTO public.historico_alteracoes (
            processo_id,
            user_id,
            campo_alterado,
            valor_antigo,
            valor_novo,
            data_alteracao
        )
        SELECT 
            NEW.id,
            auth.uid(),
            key,
            old_val,
            new_val,
            now()
        FROM jsonb_each_text(to_jsonb(OLD)) AS old_vals(key, old_val)
        JOIN jsonb_each_text(to_jsonb(NEW)) AS new_vals(key, new_val) USING (key)
        WHERE old_val IS DISTINCT FROM new_val
        AND key NOT IN ('updated_at', 'created_at');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para o log de alterações
DROP TRIGGER IF EXISTS trg_track_process_changes ON public.processos;
CREATE TRIGGER trg_track_process_changes
    AFTER UPDATE ON public.processos
    FOR EACH ROW
    EXECUTE FUNCTION public.track_process_changes();

-- 4. Garantir que RLS esteja habilitado e permissões corretas
ALTER TABLE public.historico_alteracoes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.historico_alteracoes TO authenticated;
GRANT ALL ON public.historico_alteracoes TO service_role;

CREATE POLICY "Users can view history of processes they can see"
ON public.historico_alteracoes
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.processos WHERE id = historico_alteracoes.processo_id));
