CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Service role (server-side admin operations) bypasses this check;
  -- authorization is enforced in the server functions.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.has_role(ARRAY['master','admin']) THEN
    RAISE EXCEPTION 'Você não tem permissão para alterar o perfil de acesso ou status do usuário.';
  END IF;
  RETURN NEW;
END;
$function$;