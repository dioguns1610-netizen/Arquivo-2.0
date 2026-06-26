-- ============================================================
-- ETAPA 03.1 — Criar índices nas colunas mais filtradas
-- ============================================================

-- Processos: índices parciais (apenas registros não deletados)
CREATE INDEX IF NOT EXISTS idx_processos_status
  ON public.processos (status) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_status_fisico
  ON public.processos (status_arquivo_fisico) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_deleted_at
  ON public.processos (deleted_at);

CREATE INDEX IF NOT EXISTS idx_processos_entidade_id
  ON public.processos (entidade_id) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_setor_arquivo
  ON public.processos (setor_arquivo) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_caixa
  ON public.processos (caixa) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_secretaria
  ON public.processos (secretaria_empenho) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_created_at
  ON public.processos (created_at DESC) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_processos_tipo_processo
  ON public.processos (tipo_processo) WHERE deleted_at IS NULL;

-- Índice composto para localização física
CREATE INDEX IF NOT EXISTS idx_processos_localizacao
  ON public.processos (setor_arquivo, sala_galpao, fileira, estante, prateleira, caixa)
  WHERE deleted_at IS NULL;

-- Movimentações
CREATE INDEX IF NOT EXISTS idx_movimentacoes_processo_id
  ON public.movimentacoes (processo_id);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_tipo_ativo
  ON public.movimentacoes (tipo_movimentacao, data_devolucao)
  WHERE data_devolucao IS NULL;

CREATE INDEX IF NOT EXISTS idx_movimentacoes_created_at
  ON public.movimentacoes (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_status
  ON public.movimentacoes (status);

-- Documentos
CREATE INDEX IF NOT EXISTS idx_documentos_processo_id
  ON public.documentos (processo_id);

-- Audit logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id
  ON public.audit_logs (user_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action
  ON public.audit_logs (action);

-- ============================================================
-- ETAPA 03.2 — CHECK constraints de integridade
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ck_processos_status' AND table_name = 'processos'
  ) THEN
    ALTER TABLE public.processos
      ADD CONSTRAINT ck_processos_status
      CHECK (status IN ('cadastrado','tramitacao','arquivado','extraviado','retirado','atrasado'));
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ck_processos_status_fisico' AND table_name = 'processos'
  ) THEN
    ALTER TABLE public.processos
      ADD CONSTRAINT ck_processos_status_fisico
      CHECK (status_arquivo_fisico IN ('no_arquivo','retirado','extraviado'));
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ck_processos_ano' AND table_name = 'processos'
  ) THEN
    ALTER TABLE public.processos
      ADD CONSTRAINT ck_processos_ano
      CHECK (ano >= 1900 AND ano <= EXTRACT(YEAR FROM now())::integer + 5);
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ck_mov_datas' AND table_name = 'movimentacoes'
  ) THEN
    ALTER TABLE public.movimentacoes
      ADD CONSTRAINT ck_mov_datas
      CHECK (data_devolucao IS NULL OR data_devolucao >= data_retirada);
  END IF;
END$$;

-- ============================================================
-- ETAPA 03.3 — Trigger de auditoria automática de processos
-- ============================================================

CREATE OR REPLACE FUNCTION public.audit_processos_changes()
RETURNS TRIGGER AS $$
DECLARE
  col     TEXT;
  old_val TEXT;
  new_val TEXT;
  monitored TEXT[] := ARRAY[
    'numero_processo','ano','assunto','descricao','tipo_processo',
    'status','status_arquivo_fisico','entidade_id','secretaria_empenho',
    'setor_arquivo','responsavel','valor_estimado','numero_contrato',
    'numero_empenho','sala_galpao','fileira','estante',
    'prateleira','caixa','pasta','volume'
  ];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    FOREACH col IN ARRAY monitored LOOP
      EXECUTE format('SELECT ($1).%I::text', col) INTO old_val USING OLD;
      EXECUTE format('SELECT ($1).%I::text', col) INTO new_val USING NEW;
      IF old_val IS DISTINCT FROM new_val THEN
        INSERT INTO public.historico_alteracoes
          (processo_id, campo, valor_anterior, valor_novo, user_id)
        VALUES
          (NEW.id, col, old_val, new_val, auth.uid());
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_audit_processos ON public.processos;
CREATE TRIGGER trg_audit_processos
  AFTER UPDATE ON public.processos
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_processos_changes();

-- ============================================================
-- ETAPA 05.2 — Trigger sync status_arquivo_fisico via movimentações
-- ============================================================

CREATE OR REPLACE FUNCTION public.sync_processo_status_from_mov()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.tipo_movimentacao = 'Retirada' AND NEW.data_devolucao IS NULL THEN
    UPDATE public.processos
      SET status_arquivo_fisico = 'retirado',
          updated_at = now()
      WHERE id = NEW.processo_id;
  ELSIF NEW.data_devolucao IS NOT NULL THEN
    UPDATE public.processos
      SET status_arquivo_fisico = 'no_arquivo',
          updated_at = now()
      WHERE id = NEW.processo_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_sync_processo_status ON public.movimentacoes;
CREATE TRIGGER trg_sync_processo_status
  AFTER INSERT OR UPDATE ON public.movimentacoes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_processo_status_from_mov();

-- ============================================================
-- ETAPA 05.1 — RPC get_relatorio_stats (substitui full table scan)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_relatorio_stats(
  p_data_inicio      timestamptz DEFAULT NULL,
  p_data_fim         timestamptz DEFAULT NULL,
  p_status           text[]      DEFAULT NULL,
  p_tipo_processo    text        DEFAULT NULL,
  p_secretaria       text        DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total',        COUNT(*),
    'arquivados',   COUNT(*) FILTER (WHERE p.status = 'arquivado'),
    'emTramitacao', COUNT(*) FILTER (WHERE p.status = 'tramitacao'),
    'retirados',    COUNT(*) FILTER (WHERE p.status_arquivo_fisico = 'retirado'),
    'extraviados',  COUNT(*) FILTER (WHERE p.status = 'extraviado'),
    'digitalizados',(
      SELECT COUNT(DISTINCT d.processo_id)
      FROM public.documentos d
      JOIN public.processos pp ON pp.id = d.processo_id
      WHERE pp.deleted_at IS NULL
    ),
    'porStatus', (
      SELECT json_agg(json_build_object('name', s.status, 'value', s.cnt))
      FROM (
        SELECT status, COUNT(*) AS cnt
        FROM public.processos
        WHERE deleted_at IS NULL
        GROUP BY status
      ) s
    ),
    'porSecretaria', (
      SELECT json_agg(json_build_object('name', s.sec, 'value', s.cnt))
      FROM (
        SELECT COALESCE(secretaria_empenho, 'Não Informada') AS sec, COUNT(*) AS cnt
        FROM public.processos
        WHERE deleted_at IS NULL
        GROUP BY secretaria_empenho
        ORDER BY cnt DESC
        LIMIT 10
      ) s
    ),
    'porTipo', (
      SELECT json_agg(json_build_object('name', t.tipo, 'value', t.cnt))
      FROM (
        SELECT COALESCE(tipo_processo, 'Não Informado') AS tipo, COUNT(*) AS cnt
        FROM public.processos
        WHERE deleted_at IS NULL
        GROUP BY tipo_processo
        ORDER BY cnt DESC
        LIMIT 10
      ) t
    ),
    'porMes', (
      SELECT json_agg(json_build_object('name', m.mes, 'value', m.cnt) ORDER BY m.mes)
      FROM (
        SELECT to_char(created_at, 'Mon/YY') AS mes, COUNT(*) AS cnt
        FROM public.processos
        WHERE deleted_at IS NULL
          AND created_at >= now() - INTERVAL '12 months'
        GROUP BY to_char(created_at, 'Mon/YY')
      ) m
    )
  )
  INTO result
  FROM public.processos p
  WHERE p.deleted_at IS NULL
    AND (p_data_inicio IS NULL OR p.created_at >= p_data_inicio)
    AND (p_data_fim    IS NULL OR p.created_at <= p_data_fim)
    AND (p_status      IS NULL OR p.status = ANY(p_status))
    AND (p_tipo_processo IS NULL OR p.tipo_processo = p_tipo_processo)
    AND (p_secretaria  IS NULL OR p.secretaria_empenho = p_secretaria);

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_relatorio_stats(timestamptz, timestamptz, text[], text, text) TO authenticated;

-- ============================================================
-- ETAPA 06.1 — Hardening do Storage bucket documentos
-- ============================================================

-- Dropar policies permissivas
DROP POLICY IF EXISTS "Authenticated Upload Docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Access" ON storage.objects;
DROP POLICY IF EXISTS "documentos_select_auth" ON storage.objects;
DROP POLICY IF EXISTS "documentos_upload" ON storage.objects;
DROP POLICY IF EXISTS "documentos_insert" ON storage.objects;
DROP POLICY IF EXISTS "documentos_update" ON storage.objects;
DROP POLICY IF EXISTS "documentos_delete" ON storage.objects;

-- SELECT: todos autenticados podem baixar documentos
CREATE POLICY "documentos_select"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'documentos');

-- INSERT: apenas roles com permissão de digitalização
CREATE POLICY "documentos_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documentos'
    AND public.has_role(ARRAY['master','admin','arquivista','protocolo'])
  );

-- UPDATE: apenas admin e master
CREATE POLICY "documentos_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND public.has_role(ARRAY['master','admin'])
  );

-- DELETE: apenas admin e master
CREATE POLICY "documentos_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'documentos'
    AND public.has_role(ARRAY['master','admin'])
  );
