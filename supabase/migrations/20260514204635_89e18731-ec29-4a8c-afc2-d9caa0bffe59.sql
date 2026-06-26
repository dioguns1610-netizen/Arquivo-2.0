-- Fix for WARN 1: Set search_path to public for handle_new_user
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- Fix for WARN 5, 6, 7: Revoke public/authenticated execution of SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;

-- Note: The function is meant to be called by the system (postgres/supabase_auth_admin) on trigger, 
-- so revoking from these roles is correct and secure.