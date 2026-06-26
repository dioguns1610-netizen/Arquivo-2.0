-- ============================================================
-- ETAPA 02.1 — Corrigir get_arquivo_hierarchy (setor_arquivo ausente)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
RETURNS TABLE(
  unidade_id   uuid,
  unidade_nome text,
  setor_arquivo text,
  sala_galpao   text,
  fileira       text,
  estante       text,
  prateleira    text,
  caixa         text,
  processos_count bigint
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id,
    u.nome,
    p.setor_arquivo,
    p.sala_galpao,
    p.fileira,
    p.estante,
    p.prateleira,
    p.caixa,
    COUNT(p.id)::bigint AS processos_count
  FROM public.processos p
  LEFT JOIN public.unidades_arquivo u ON p.unidade_id = u.id
  WHERE p.deleted_at IS NULL
  GROUP BY
    u.id, u.nome,
    p.setor_arquivo, p.sala_galpao, p.fileira,
    p.estante, p.prateleira, p.caixa
  ORDER BY
    u.nome NULLS LAST,
    p.setor_arquivo NULLS LAST,
    p.sala_galpao NULLS LAST;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_arquivo_hierarchy() TO authenticated;

-- ============================================================
-- ETAPA 02.2 — Corrigir get_movimentacoes_search (campos incompatíveis)
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_movimentacoes_search(p_search text)
RETURNS TABLE(
  id                           uuid,
  processo_id                  uuid,
  tipo_movimentacao            text,
  data_retirada                timestamptz,
  data_prevista_devolucao      date,
  data_devolucao               timestamptz,
  servidor_retirou             text,
  secretaria_solicitante       text,
  observacao                   text,
  status                       text,
  registrado_por_retirada      uuid,
  registrado_por_devolucao     uuid,
  created_at                   timestamptz,
  updated_at                   timestamptz,
  processo_json                jsonb,
  reg_retirada_perfil          jsonb,
  reg_devolucao_perfil         jsonb,
  total_count                  bigint
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH filtered AS (
    SELECT
      m.*,
      (
        SELECT jsonb_build_object(
          'id', pr.id,
          'numero_processo', pr.numero_processo,
          'ano', pr.ano,
          'assunto', pr.assunto
        )
        FROM public.processos pr WHERE pr.id = m.processo_id
      ) AS proc_json,
      (
        SELECT jsonb_build_object('full_name', pf.full_name)
        FROM public.profiles pf WHERE pf.id = m.registrado_por_retirada
      ) AS ret_perfil,
      (
        SELECT jsonb_build_object('full_name', pf.full_name)
        FROM public.profiles pf WHERE pf.id = m.registrado_por_devolucao
      ) AS dev_perfil,
      COUNT(*) OVER() AS total_cnt
    FROM public.movimentacoes m
    JOIN public.processos pr2 ON m.processo_id = pr2.id
    WHERE
      pr2.numero_processo ILIKE '%' || p_search || '%'
      OR m.servidor_retirou ILIKE '%' || p_search || '%'
      OR m.secretaria_solicitante ILIKE '%' || p_search || '%'
  )
  SELECT
    f.id,
    f.processo_id,
    f.tipo_movimentacao,
    f.data_retirada,
    f.data_prevista_devolucao,
    f.data_devolucao,
    f.servidor_retirou,
    f.secretaria_solicitante,
    f.observacao,
    f.status,
    f.registrado_por_retirada,
    f.registrado_por_devolucao,
    f.created_at,
    f.updated_at,
    f.proc_json,
    f.ret_perfil,
    f.dev_perfil,
    f.total_cnt
  FROM filtered f
  ORDER BY f.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_movimentacoes_search(text) TO authenticated;
