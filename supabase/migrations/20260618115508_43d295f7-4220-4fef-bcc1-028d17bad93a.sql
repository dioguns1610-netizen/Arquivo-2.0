CREATE OR REPLACE FUNCTION public.get_movimentacoes_search(p_search text)
 RETURNS TABLE(id uuid, processo_id uuid, tipo_movimentacao text, data_movimentacao timestamp with time zone, data_prevista_devolucao timestamp with time zone, data_devolucao timestamp with time zone, servidor_retirou text, secretaria_solicitante text, observacoes text, status text, registrado_por_retirada uuid, registrado_por_devolucao uuid, created_at timestamp with time zone, updated_at timestamp with time zone, processo_json jsonb, registrado_por_retirada_perfil_json jsonb, registrado_por_devolucao_perfil_json jsonb, total_count bigint)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
           OR p.assunto ILIKE '%' || p_search || '%'
           OR p.ano::text ILIKE '%' || p_search || '%'
           OR m.servidor_retirou ILIKE '%' || p_search || '%'
           OR m.secretaria_solicitante ILIKE '%' || p_search || '%'
    )
    SELECT 
        fm.id, fm.processo_id, fm.tipo_movimentacao, fm.data_movimentacao, fm.data_prevista_devolucao, 
        fm.data_devolucao, fm.servidor_retirou, fm.secretaria_solicitante, fm.observacoes, fm.status, 
        fm.registrado_por_retirada, fm.registrado_por_devolucao, fm.created_at, fm.updated_at,
        fm.processo_json, fm.registrado_por_retirada_perfil_json, fm.registrado_por_devolucao_perfil_json,
        fm.total_count
    FROM filtered_movs fm;
END;
$function$;