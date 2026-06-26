-- Revoke execute on handle_new_user from PUBLIC to be sure
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

-- Ensure get_processes_with_documents_count is protected
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;

-- Ensure search_path is set for all public functions
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.get_processes_with_documents_count(text) SET search_path = public;