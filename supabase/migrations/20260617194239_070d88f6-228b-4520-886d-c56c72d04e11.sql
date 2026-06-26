CREATE OR REPLACE FUNCTION public.track_process_changes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    IF (TG_OP = 'UPDATE') THEN
        INSERT INTO public.historico_alteracoes (
            processo_id,
            user_id,
            campo,
            valor_anterior,
            valor_novo,
            created_at
        )
        SELECT 
            NEW.id,
            auth.uid(),
            key,
            old_val,
            new_val,
            now()
        FROM jsonb_each_text(to_jsonb(OLD)) AS old_vals(key, old_val)
        JOIN jsonb_each_text(to_jsonb(NEW)) AS new_vals(key, new_val) USING (key)
        WHERE old_val IS DISTINCT FROM new_val
        AND key NOT IN ('updated_at', 'created_at');
    END IF;
    RETURN NEW;
END;
$function$;