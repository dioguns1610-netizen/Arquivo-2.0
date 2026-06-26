DROP FUNCTION IF EXISTS public.get_arquivo_hierarchy();

CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
 RETURNS TABLE(setor_arquivo text, sala_galpao text, fileira text, estante text, prateleira text, caixa text, processos_count bigint)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN QUERY
    SELECT
        p.setor_arquivo, p.sala_galpao, p.fileira, p.estante, p.prateleira, p.caixa,
        COUNT(p.id) as processos_count
    FROM processos p
    WHERE p.deleted_at IS NULL
    GROUP BY p.setor_arquivo, p.sala_galpao, p.fileira, p.estante, p.prateleira, p.caixa
    ORDER BY p.setor_arquivo NULLS LAST, p.sala_galpao NULLS LAST, p.fileira NULLS LAST, p.estante NULLS LAST, p.prateleira NULLS LAST, p.caixa NULLS LAST;
END;
$function$;