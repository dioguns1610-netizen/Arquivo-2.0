-- 1. Remove overly-permissive public policies
DROP POLICY IF EXISTS "processos_insert_all" ON public.processos;
DROP POLICY IF EXISTS "processos_update_all" ON public.processos;
DROP POLICY IF EXISTS "processos_delete_all" ON public.processos;

DROP POLICY IF EXISTS "movimentacoes_insert_all" ON public.movimentacoes;
DROP POLICY IF EXISTS "movimentacoes_update_all" ON public.movimentacoes;
DROP POLICY IF EXISTS "movimentacoes_delete_all" ON public.movimentacoes;
DROP POLICY IF EXISTS "movimentacoes_select_all" ON public.movimentacoes;

DROP POLICY IF EXISTS "documentos_insert_all" ON public.documentos;
DROP POLICY IF EXISTS "documentos_update_all" ON public.documentos;
DROP POLICY IF EXISTS "documentos_delete_all" ON public.documentos;
DROP POLICY IF EXISTS "documentos_select_all" ON public.documentos;

DROP POLICY IF EXISTS "caixas_insert_all" ON public.caixas;
DROP POLICY IF EXISTS "caixas_update_all" ON public.caixas;
DROP POLICY IF EXISTS "caixas_delete_all" ON public.caixas;
DROP POLICY IF EXISTS "caixas_select_all" ON public.caixas;

DROP POLICY IF EXISTS "unidades_arquivo_insert_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_update_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_delete_all" ON public.unidades_arquivo;
DROP POLICY IF EXISTS "unidades_arquivo_select_all" ON public.unidades_arquivo;

-- 2. Ensure authenticated-only read for caixas/documentos/unidades (the *_all ALL policy already covers this)
-- Add SELECT-friendly policies where the ALL policy uses qual auth.uid() IS NOT NULL (already covers SELECT).

-- 3. entidades: keep read for authenticated staff, restrict writes by role
DROP POLICY IF EXISTS "entidades_all" ON public.entidades;
CREATE POLICY "entidades_select" ON public.entidades FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "entidades_insert" ON public.entidades FOR INSERT TO authenticated WITH CHECK (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
CREATE POLICY "entidades_update" ON public.entidades FOR UPDATE TO authenticated USING (public.has_role(ARRAY['master','admin','arquivista','protocolo']));
CREATE POLICY "entidades_delete" ON public.entidades FOR DELETE TO authenticated USING (public.has_role(ARRAY['master','admin']));

-- 4. Privilege escalation prevention on profiles
DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.has_role(ARRAY['master','admin']));

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.has_role(ARRAY['master','admin']) THEN
    RAISE EXCEPTION 'Você não tem permissão para alterar o perfil de acesso ou status do usuário.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_profile_priv_esc ON public.profiles;
CREATE TRIGGER trg_prevent_profile_priv_esc
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 5. user_sessions INSERT/DELETE policies
CREATE POLICY "user_sessions_insert_own" ON public.user_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_sessions_delete_own" ON public.user_sessions FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 6. Storage policies: avatars ownership (owner or admin)
DROP POLICY IF EXISTS "Authenticated Update" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Usuários autenticados podem subir avatars" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem atualizar seus avatars" ON storage.objects;
DROP POLICY IF EXISTS "Usuários podem deletar seus avatars" ON storage.objects;

CREATE POLICY "avatars_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(ARRAY['master','admin'])));
CREATE POLICY "avatars_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(ARRAY['master','admin'])));
CREATE POLICY "avatars_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(ARRAY['master','admin'])));

-- branding: remove permissive policies, keep admin-only
DROP POLICY IF EXISTS "Usuários autorizados podem subir logos" ON storage.objects;
DROP POLICY IF EXISTS "Usuários autorizados podem atualizar logos" ON storage.objects;
DROP POLICY IF EXISTS "Logos de branding são públicos" ON storage.objects;

-- documentos: restrict select to authenticated (already), tighten so listing requires auth
DROP POLICY IF EXISTS "Authenticated Access" ON storage.objects;
CREATE POLICY "documentos_select_auth" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'documentos');

-- 7. Function search_path fixes
CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
 RETURNS TABLE(unidade_id uuid, unidade_nome text, sala_galpao text, fileira text, estante text, prateleira text, caixa text, processos_count bigint)
 LANGUAGE plpgsql
 SET search_path = public
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as unidade_id, u.nome as unidade_nome, p.sala_galpao, p.fileira, p.estante, p.prateleira, p.caixa,
        COUNT(p.id) as processos_count
    FROM processos p
    LEFT JOIN unidades_arquivo u ON p.unidade_id = u.id
    WHERE p.deleted_at IS NULL
    GROUP BY u.id, u.nome, p.sala_galpao, p.fileira, p.estante, p.prateleira, p.caixa
    ORDER BY u.nome NULLS LAST, p.sala_galpao NULLS LAST, p.fileira NULLS LAST, p.estante NULLS LAST, p.prateleira NULLS LAST, p.caixa NULLS LAST;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_movimentacoes_search(p_search text)
 RETURNS TABLE(id uuid, processo_id uuid, tipo_movimentacao text, data_movimentacao timestamp with time zone, data_prevista_devolucao timestamp with time zone, data_devolucao timestamp with time zone, servidor_retirou text, secretaria_solicitante text, observacoes text, status text, registrado_por_retirada uuid, registrado_por_devolucao uuid, created_at timestamp with time zone, updated_at timestamp with time zone, processo_json jsonb, registrado_por_retirada_perfil_json jsonb, registrado_por_devolucao_perfil_json jsonb, total_count bigint)
 LANGUAGE plpgsql
 SET search_path = public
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

-- 8. Revoke anonymous access to SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.has_role(text[]) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_dashboard_stats(integer) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp without time zone) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_digitalizacao_pendentes(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(timestamp without time zone) TO authenticated;
