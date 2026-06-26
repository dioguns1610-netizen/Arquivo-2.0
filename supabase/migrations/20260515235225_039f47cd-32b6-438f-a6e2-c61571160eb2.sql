CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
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
$$;