-- Função para obter estatísticas completas do Dashboard em uma única chamada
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
