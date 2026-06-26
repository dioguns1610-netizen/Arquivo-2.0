CREATE OR REPLACE FUNCTION public.get_processos_sem_anexos(
  p_search text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_status_arquivo_fisico text DEFAULT NULL,
  p_secretaria_empenho text DEFAULT NULL,
  p_setor_arquivo text DEFAULT NULL,
  p_caixa text DEFAULT NULL,
  p_fileira text DEFAULT NULL,
  p_sala_galpao text DEFAULT NULL,
  p_entidade_id uuid DEFAULT NULL,
  p_data_inicio timestamptz DEFAULT NULL,
  p_data_fim timestamptz DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 10
)
RETURNS json
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_offset integer := (GREATEST(p_page, 1) - 1) * p_page_size;
  v_total bigint;
  v_data json;
BEGIN
  WITH base AS (
    SELECT p.*
    FROM public.processos p
    WHERE p.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.documentos d WHERE d.processo_id = p.id
      )
      AND (p_status IS NULL OR p.status = p_status)
      AND (p_status_arquivo_fisico IS NULL OR p.status_arquivo_fisico = p_status_arquivo_fisico)
      AND (p_secretaria_empenho IS NULL OR p.secretaria_empenho = p_secretaria_empenho)
      AND (p_setor_arquivo IS NULL OR p.setor_arquivo = p_setor_arquivo)
      AND (p_caixa IS NULL OR p.caixa = p_caixa)
      AND (p_fileira IS NULL OR p.fileira = p_fileira)
      AND (p_sala_galpao IS NULL OR p.sala_galpao = p_sala_galpao)
      AND (p_entidade_id IS NULL OR p.entidade_id = p_entidade_id)
      AND (p_data_inicio IS NULL OR p.created_at >= p_data_inicio)
      AND (p_data_fim IS NULL OR p.created_at <= p_data_fim)
      AND (
        p_search IS NULL OR p_search = '' OR
        p.numero_processo ILIKE '%' || p_search || '%' OR
        p.assunto ILIKE '%' || p_search || '%' OR
        p.secretaria_empenho ILIKE '%' || p_search || '%' OR
        p.id_legado ILIKE '%' || p_search || '%'
      )
  )
  SELECT count(*) INTO v_total FROM base;

  WITH base AS (
    SELECT p.*
    FROM public.processos p
    WHERE p.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.documentos d WHERE d.processo_id = p.id
      )
      AND (p_status IS NULL OR p.status = p_status)
      AND (p_status_arquivo_fisico IS NULL OR p.status_arquivo_fisico = p_status_arquivo_fisico)
      AND (p_secretaria_empenho IS NULL OR p.secretaria_empenho = p_secretaria_empenho)
      AND (p_setor_arquivo IS NULL OR p.setor_arquivo = p_setor_arquivo)
      AND (p_caixa IS NULL OR p.caixa = p_caixa)
      AND (p_fileira IS NULL OR p.fileira = p_fileira)
      AND (p_sala_galpao IS NULL OR p.sala_galpao = p_sala_galpao)
      AND (p_entidade_id IS NULL OR p.entidade_id = p_entidade_id)
      AND (p_data_inicio IS NULL OR p.created_at >= p_data_inicio)
      AND (p_data_fim IS NULL OR p.created_at <= p_data_fim)
      AND (
        p_search IS NULL OR p_search = '' OR
        p.numero_processo ILIKE '%' || p_search || '%' OR
        p.assunto ILIKE '%' || p_search || '%' OR
        p.secretaria_empenho ILIKE '%' || p_search || '%' OR
        p.id_legado ILIKE '%' || p_search || '%'
      )
    ORDER BY p.created_at DESC
    LIMIT p_page_size OFFSET v_offset
  )
  SELECT json_agg(
    json_build_object(
      'id', b.id,
      'id_arquivo', b.id_arquivo,
      'numero_processo', b.numero_processo,
      'ano', b.ano,
      'assunto', b.assunto,
      'status', b.status,
      'tipo_processo', b.tipo_processo,
      'codigo_localizacao_auto', b.codigo_localizacao_auto,
      'created_at', b.created_at,
      'entidades', (
        SELECT json_build_object('nome_razao_social', e.nome_razao_social)
        FROM public.entidades e WHERE e.id = b.entidade_id
      )
    )
  ) INTO v_data FROM base b;

  RETURN json_build_object('data', COALESCE(v_data, '[]'::json), 'count', v_total);
END;
$function$;