-- Switch existing RPC functions to SECURITY INVOKER
-- This automatically makes them safer as they will respect the caller's RLS.

ALTER FUNCTION public.get_dashboard_stats(integer) SECURITY INVOKER;
ALTER FUNCTION public.has_role(text[]) SECURITY INVOKER;
ALTER FUNCTION public.get_digitalizacao_pendentes(text, integer) SECURITY INVOKER;
ALTER FUNCTION public.get_processes_with_documents_count(timestamp without time zone) SECURITY INVOKER;
ALTER FUNCTION public.get_arquivo_hierarchy() SECURITY INVOKER;
ALTER FUNCTION public.get_movimentacoes_search(text) SECURITY INVOKER;

-- Re-verify privileges
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp without time zone) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_arquivo_hierarchy() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_movimentacoes_search(text) TO authenticated;
