-- Ajustes de segurança nas funções
ALTER FUNCTION public.get_dashboard_stats(integer) SET search_path = public;
ALTER FUNCTION public.get_digitalizacao_pendentes(text, integer) SET search_path = public;
ALTER FUNCTION public.get_processes_with_documents_count(timestamp) SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- Revogar execução pública (anon/authenticated por padrão em algumas configurações)
REVOKE EXECUTE ON FUNCTION public.get_dashboard_stats(integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

-- Conceder execução apenas para usuários autenticados (ou apenas admin se necessário)
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp) TO authenticated;
