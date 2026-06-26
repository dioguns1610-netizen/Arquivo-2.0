-- 1. Corrigir search_path e permissões para handle_new_user
ALTER FUNCTION public.handle_new_user() SET search_path = public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- 2. Corrigir search_path e permissões para track_process_changes
ALTER FUNCTION public.track_process_changes() SET search_path = public;
REVOKE EXECUTE ON FUNCTION public.track_process_changes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_process_changes() TO service_role;
GRANT EXECUTE ON FUNCTION public.track_process_changes() TO authenticated;

-- 3. Ativar trigger de criação de perfil
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
