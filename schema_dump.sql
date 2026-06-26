--
-- PostgreSQL database dump
--

\restrict ToPf7jLS75VpBZvBjTovfNovrSwOOA5n8JjfbD0KhtEdBkSaqED3I76eVRbRjOk

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'SQL_ASCII';
SET standard_conforming_strings = off;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET escape_string_warning = off;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: get_arquivo_hierarchy(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_arquivo_hierarchy() RETURNS TABLE(unidade_id uuid, unidade_nome text, sala_galpao text, fileira text, estante text, prateleira text, caixa text, processos_count bigint)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as unidade_id,
        u.nome as unidade_nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa,
        COUNT(p.id) as processos_count
    FROM processos p
    LEFT JOIN unidades_arquivo u ON p.unidade_id = u.id
    WHERE p.deleted_at IS NULL
    GROUP BY 
        u.id,
        u.nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa
    ORDER BY 
        u.nome NULLS LAST,
        p.sala_galpao NULLS LAST,
        p.fileira NULLS LAST,
        p.estante NULLS LAST,
        p.prateleira NULLS LAST,
        p.caixa NULLS LAST;
END;
$$;


--
-- Name: get_dashboard_stats(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_dashboard_stats(p_periodo_dias integer DEFAULT 30) RETURNS json
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    result json;
    v_start_date timestamp;
    v_total bigint;
    v_in_arquivo bigint;
    v_em_tramitacao bigint;
    v_em_atraso bigint;
    v_com_anexo bigint;
    v_sem_localizacao bigint;
    v_recentes_mov json;
    v_recentes_proc json;
    v_por_secretaria json;
    v_mov_por_mes json;
BEGIN
    IF p_periodo_dias > 0 THEN
        v_start_date := now() - (p_periodo_dias || ' days')::interval;
    ELSE
        v_start_date := '1970-01-01'::timestamp;
    END IF;

    -- Totais básicos
    SELECT count(*) INTO v_total FROM public.processos WHERE deleted_at IS NULL AND created_at >= v_start_date;
    SELECT count(*) INTO v_in_arquivo FROM public.processos WHERE deleted_at IS NULL AND status_arquivo_fisico = 'no_arquivo' AND created_at >= v_start_date;
    SELECT count(*) INTO v_em_tramitacao FROM public.processos WHERE deleted_at IS NULL AND status = 'tramitacao' AND created_at >= v_start_date;
    
    -- Em atraso (movimentações ativas com prazo vencido)
    SELECT count(*) INTO v_em_atraso 
    FROM public.movimentacoes 
    WHERE status = 'ativo' AND data_devolucao IS NULL AND data_prevista_devolucao < now()::date;

    -- Com anexo (processos que tem pelo menos um documento)
    SELECT count(DISTINCT processo_id) INTO v_com_anexo 
    FROM public.documentos d
    JOIN public.processos p ON d.processo_id = p.id
    WHERE p.deleted_at IS NULL AND p.created_at >= v_start_date;

    -- Sem localização
    SELECT count(*) INTO v_sem_localizacao FROM public.processos WHERE deleted_at IS NULL AND sala_galpao IS NULL AND created_at >= v_start_date;

    -- Movimentações recentes
    SELECT json_agg(t) INTO v_recentes_mov FROM (
        SELECT m.*, p.numero_processo, p.ano, pr.full_name as registrado_por_nome
        FROM public.movimentacoes m
        LEFT JOIN public.processos p ON m.processo_id = p.id
        LEFT JOIN public.profiles pr ON m.registrado_por_retirada = pr.id
        ORDER BY m.created_at DESC
        LIMIT 5
    ) t;

    -- Processos recentes
    SELECT json_agg(t) INTO v_recentes_proc FROM (
        SELECT * FROM public.processos 
        WHERE deleted_at IS NULL 
        ORDER BY created_at DESC 
        LIMIT 5
    ) t;

    -- Por secretaria
    SELECT json_agg(t) INTO v_por_secretaria FROM (
        SELECT secretaria_empenho as name, count(*) as value
        FROM public.processos 
        WHERE deleted_at IS NULL AND created_at >= v_start_date
        GROUP BY secretaria_empenho
        ORDER BY value DESC
        LIMIT 10
    ) t;

    -- Movimentações por mês (últimos 6 meses)
    SELECT json_agg(t) INTO v_mov_por_mes FROM (
        SELECT to_char(created_at, 'Mon') as name, count(*) as value, min(created_at) as sort_key
        FROM public.movimentacoes
        WHERE created_at >= now() - interval '6 months'
        GROUP BY name
        ORDER BY sort_key
    ) t;

    SELECT json_build_object(
        'total', v_total,
        'inArquivo', v_in_arquivo,
        'emAnalise', v_em_tramitacao,
        'emAtraso', v_em_atraso,
        'comAnexo', v_com_anexo,
        'semLocalizacao', v_sem_localizacao,
        'semAnexo', v_total - v_com_anexo,
        'recentesMov', COALESCE(v_recentes_mov, '[]'::json),
        'recentesProcessos', COALESCE(v_recentes_proc, '[]'::json),
        'porSecretaria', COALESCE(v_por_secretaria, '[]'::json),
        'movPorMes', COALESCE(v_mov_por_mes, '[]'::json)
    ) INTO result;

    RETURN result;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: processos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.processos (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    id_arquivo text,
    numero_processo text NOT NULL,
    ano integer NOT NULL,
    assunto text,
    descricao text,
    tipo_processo text,
    status text DEFAULT 'cadastrado'::text,
    status_arquivo_fisico text DEFAULT 'no_arquivo'::text,
    entidade_id uuid,
    secretaria_empenho text,
    setor_arquivo text,
    responsavel text,
    valor_estimado numeric(15,2),
    numero_contrato text,
    numero_empenho text[],
    data_empenho date DEFAULT CURRENT_DATE,
    data_contrato date,
    sala_galpao text,
    fileira text,
    estante text,
    prateleira text,
    caixa text,
    pasta text,
    volume text,
    codigo_localizacao_auto text,
    created_by uuid,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    unidade_id uuid,
    fonte_recurso text,
    id_legado text
);


--
-- Name: get_digitalizacao_pendentes(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_digitalizacao_pendentes(p_search text DEFAULT ''::text, p_limit integer DEFAULT 20) RETURNS SETOF public.processos
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
    RETURN QUERY
    SELECT p.*
    FROM public.processos p
    LEFT JOIN public.documentos d ON p.id = d.processo_id
    WHERE p.deleted_at IS NULL
      AND d.id IS NULL
      AND (
          p_search = '' OR 
          p.numero_processo ILIKE '%' || p_search || '%' OR 
          p.assunto ILIKE '%' || p_search || '%'
      )
    ORDER BY p.created_at DESC
    LIMIT p_limit;
END;
$$;


--
-- Name: get_movimentacoes_search(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_movimentacoes_search(p_search text) RETURNS TABLE(id uuid, processo_id uuid, tipo_movimentacao text, data_movimentacao timestamp with time zone, data_prevista_devolucao timestamp with time zone, data_devolucao timestamp with time zone, servidor_retirou text, secretaria_solicitante text, observacoes text, status text, registrado_por_retirada uuid, registrado_por_devolucao uuid, created_at timestamp with time zone, updated_at timestamp with time zone, processo_json jsonb, registrado_por_retirada_perfil_json jsonb, registrado_por_devolucao_perfil_json jsonb, total_count bigint)
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: get_processes_with_documents_count(timestamp without time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_processes_with_documents_count(start_date timestamp without time zone DEFAULT NULL::timestamp without time zone) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
    RETURN (
        SELECT count(DISTINCT processo_id)
        FROM public.documentos d
        JOIN public.processos p ON d.processo_id = p.id
        WHERE p.deleted_at IS NULL
        AND (start_date IS NULL OR p.created_at >= start_date)
    );
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    CASE 
      WHEN NEW.email = 'adm@mestre.com' OR NEW.email = 'master@sistema.com' THEN 'master'
      ELSE 'consulta'
    END,
    true
  )
  ON CONFLICT (id) DO UPDATE 
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
  RETURN NEW;
END;
$$;


--
-- Name: has_role(text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(target_roles text[]) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  RETURN (
    SELECT role IN (SELECT unnest(target_roles))
    FROM public.profiles
    WHERE id = auth.uid()
  );
END;
$$;


--
-- Name: update_location_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_location_code() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.codigo_localizacao_auto = CONCAT_WS('-', 
    NULLIF(TRIM(NEW.sala_galpao), ''),
    NULLIF(TRIM(NEW.fileira), ''),
    NULLIF(TRIM(NEW.estante), ''),
    NULLIF(TRIM(NEW.prateleira), ''),
    NULLIF(TRIM(NEW.caixa), '')
  );
  RETURN NEW;
END;
$$;


--
-- Name: update_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;


--
-- Name: app_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_settings (
    key text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    action text NOT NULL,
    user_id uuid,
    user_name text,
    email text,
    perfil text,
    setor text,
    secretaria text,
    tabela text,
    registro_id text,
    valor_anterior text,
    valor_novo text,
    justificativa text,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: caixas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.caixas (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    codigo text NOT NULL,
    sala_galpao text,
    fileira text,
    estante text,
    prateleira text,
    descricao text,
    created_at timestamp with time zone DEFAULT now(),
    unidade_id uuid
);


--
-- Name: cidades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cidades (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    nome text NOT NULL,
    uf_sigla character(2)
);


--
-- Name: documentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documentos (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    processo_id uuid NOT NULL,
    nome text NOT NULL,
    tipo_documental text,
    url text NOT NULL,
    tamanho_bytes bigint,
    mime_type text,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: entidades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entidades (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    nome_razao_social text NOT NULL,
    documento text,
    tipo text,
    email text,
    telefone text,
    cidade text,
    uf text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT entidades_tipo_check CHECK ((tipo = ANY (ARRAY['PF'::text, 'PJ'::text])))
);


--
-- Name: historico_alteracoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historico_alteracoes (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    processo_id uuid,
    campo text NOT NULL,
    valor_anterior text,
    valor_novo text,
    justificativa text,
    user_id uuid,
    user_name text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: movimentacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.movimentacoes (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    processo_id uuid NOT NULL,
    tipo_movimentacao text NOT NULL,
    status text DEFAULT 'ativo'::text,
    secretaria_solicitante text,
    servidor_retirou text,
    servidor_devolveu text,
    data_retirada timestamp with time zone,
    data_prevista_devolucao date,
    data_devolucao timestamp with time zone,
    registrado_por_retirada uuid,
    registrado_por_devolucao uuid,
    observacao text,
    observacao_devolucao text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT movimentacoes_tipo_movimentacao_check CHECK ((tipo_movimentacao = ANY (ARRAY['Retirada'::text, 'Devolução'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text,
    role text DEFAULT 'consulta'::text,
    email text,
    setor text,
    secretaria text,
    avatar_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['master'::text, 'admin'::text, 'arquivista'::text, 'protocolo'::text, 'auditor'::text, 'consulta'::text])))
);


--
-- Name: ufs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ufs (
    sigla character(2) NOT NULL,
    nome text NOT NULL
);


--
-- Name: unidades_arquivo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unidades_arquivo (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nome text NOT NULL,
    descricao text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_sessions (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    user_id uuid,
    ip_address text,
    login_at timestamp with time zone DEFAULT now(),
    logout_at timestamp with time zone
);


--
-- Name: app_settings app_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_pkey PRIMARY KEY (key);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: caixas caixas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.caixas
    ADD CONSTRAINT caixas_pkey PRIMARY KEY (id);


--
-- Name: cidades cidades_nome_uf_sigla_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cidades
    ADD CONSTRAINT cidades_nome_uf_sigla_key UNIQUE (nome, uf_sigla);


--
-- Name: cidades cidades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cidades
    ADD CONSTRAINT cidades_pkey PRIMARY KEY (id);


--
-- Name: documentos documentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos
    ADD CONSTRAINT documentos_pkey PRIMARY KEY (id);


--
-- Name: entidades entidades_documento_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entidades
    ADD CONSTRAINT entidades_documento_key UNIQUE (documento);


--
-- Name: entidades entidades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entidades
    ADD CONSTRAINT entidades_pkey PRIMARY KEY (id);


--
-- Name: historico_alteracoes historico_alteracoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historico_alteracoes
    ADD CONSTRAINT historico_alteracoes_pkey PRIMARY KEY (id);


--
-- Name: movimentacoes movimentacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimentacoes
    ADD CONSTRAINT movimentacoes_pkey PRIMARY KEY (id);


--
-- Name: processos processos_numero_processo_ano_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processos
    ADD CONSTRAINT processos_numero_processo_ano_key UNIQUE (numero_processo, ano);


--
-- Name: processos processos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processos
    ADD CONSTRAINT processos_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: ufs ufs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ufs
    ADD CONSTRAINT ufs_pkey PRIMARY KEY (sigla);


--
-- Name: unidades_arquivo unidades_arquivo_nome_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidades_arquivo
    ADD CONSTRAINT unidades_arquivo_nome_key UNIQUE (nome);


--
-- Name: unidades_arquivo unidades_arquivo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidades_arquivo
    ADD CONSTRAINT unidades_arquivo_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: idx_processos_id_legado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_processos_id_legado ON public.processos USING btree (id_legado);


--
-- Name: idx_processos_numero_ano; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_processos_numero_ano ON public.processos USING btree (numero_processo, ano);


--
-- Name: entidades trg_entidades_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_entidades_updated_at BEFORE UPDATE ON public.entidades FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: movimentacoes trg_movimentacoes_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_movimentacoes_updated_at BEFORE UPDATE ON public.movimentacoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: processos trg_processos_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_processos_updated_at BEFORE UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: profiles trg_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: processos trg_update_location_code; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_location_code BEFORE INSERT OR UPDATE ON public.processos FOR EACH ROW EXECUTE FUNCTION public.update_location_code();


--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: caixas caixas_unidade_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.caixas
    ADD CONSTRAINT caixas_unidade_id_fkey FOREIGN KEY (unidade_id) REFERENCES public.unidades_arquivo(id);


--
-- Name: cidades cidades_uf_sigla_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cidades
    ADD CONSTRAINT cidades_uf_sigla_fkey FOREIGN KEY (uf_sigla) REFERENCES public.ufs(sigla);


--
-- Name: documentos documentos_processo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos
    ADD CONSTRAINT documentos_processo_id_fkey FOREIGN KEY (processo_id) REFERENCES public.processos(id) ON DELETE CASCADE;


--
-- Name: documentos documentos_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documentos
    ADD CONSTRAINT documentos_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.profiles(id);


--
-- Name: historico_alteracoes historico_alteracoes_processo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historico_alteracoes
    ADD CONSTRAINT historico_alteracoes_processo_id_fkey FOREIGN KEY (processo_id) REFERENCES public.processos(id);


--
-- Name: historico_alteracoes historico_alteracoes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historico_alteracoes
    ADD CONSTRAINT historico_alteracoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id);


--
-- Name: movimentacoes movimentacoes_processo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimentacoes
    ADD CONSTRAINT movimentacoes_processo_id_fkey FOREIGN KEY (processo_id) REFERENCES public.processos(id);


--
-- Name: movimentacoes movimentacoes_registrado_por_devolucao_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimentacoes
    ADD CONSTRAINT movimentacoes_registrado_por_devolucao_fkey FOREIGN KEY (registrado_por_devolucao) REFERENCES public.profiles(id);


--
-- Name: movimentacoes movimentacoes_registrado_por_retirada_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimentacoes
    ADD CONSTRAINT movimentacoes_registrado_por_retirada_fkey FOREIGN KEY (registrado_por_retirada) REFERENCES public.profiles(id);


--
-- Name: processos processos_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processos
    ADD CONSTRAINT processos_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id);


--
-- Name: processos processos_entidade_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processos
    ADD CONSTRAINT processos_entidade_id_fkey FOREIGN KEY (entidade_id) REFERENCES public.entidades(id);


--
-- Name: processos processos_unidade_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.processos
    ADD CONSTRAINT processos_unidade_id_fkey FOREIGN KEY (unidade_id) REFERENCES public.unidades_arquivo(id);


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: app_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: app_settings app_settings_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_settings_admin ON public.app_settings TO authenticated USING (public.has_role(ARRAY['master'::text, 'admin'::text]));


--
-- Name: app_settings app_settings_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_settings_select ON public.app_settings FOR SELECT TO authenticated USING (true);


--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs audit_logs_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: audit_logs audit_logs_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(ARRAY['master'::text, 'admin'::text, 'auditor'::text]));


--
-- Name: caixas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.caixas ENABLE ROW LEVEL SECURITY;

--
-- Name: caixas caixas_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY caixas_all ON public.caixas TO authenticated USING (true) WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: caixas caixas_delete_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY caixas_delete_all ON public.caixas FOR DELETE USING (true);


--
-- Name: caixas caixas_insert_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY caixas_insert_all ON public.caixas FOR INSERT WITH CHECK (true);


--
-- Name: caixas caixas_select_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY caixas_select_all ON public.caixas FOR SELECT USING (true);


--
-- Name: caixas caixas_update_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY caixas_update_all ON public.caixas FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: cidades; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cidades ENABLE ROW LEVEL SECURITY;

--
-- Name: cidades cidades_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY cidades_select ON public.cidades FOR SELECT TO authenticated USING (true);


--
-- Name: documentos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.documentos ENABLE ROW LEVEL SECURITY;

--
-- Name: documentos documentos_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_all ON public.documentos TO authenticated USING (true) WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: documentos documentos_delete_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_delete_all ON public.documentos FOR DELETE USING (true);


--
-- Name: documentos documentos_insert_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_insert_all ON public.documentos FOR INSERT WITH CHECK (true);


--
-- Name: documentos documentos_select_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_select_all ON public.documentos FOR SELECT USING (true);


--
-- Name: documentos documentos_update_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY documentos_update_all ON public.documentos FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: entidades; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.entidades ENABLE ROW LEVEL SECURITY;

--
-- Name: entidades entidades_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY entidades_all ON public.entidades TO authenticated USING (true) WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: historico_alteracoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.historico_alteracoes ENABLE ROW LEVEL SECURITY;

--
-- Name: historico_alteracoes historico_alteracoes_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY historico_alteracoes_insert ON public.historico_alteracoes FOR INSERT TO authenticated WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: historico_alteracoes historico_alteracoes_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY historico_alteracoes_select ON public.historico_alteracoes FOR SELECT TO authenticated USING (true);


--
-- Name: movimentacoes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.movimentacoes ENABLE ROW LEVEL SECURITY;

--
-- Name: movimentacoes movimentacoes_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_all ON public.movimentacoes TO authenticated USING (public.has_role(ARRAY['master'::text, 'admin'::text, 'arquivista'::text, 'protocolo'::text]));


--
-- Name: movimentacoes movimentacoes_delete_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_delete_all ON public.movimentacoes FOR DELETE USING (true);


--
-- Name: movimentacoes movimentacoes_insert_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_insert_all ON public.movimentacoes FOR INSERT WITH CHECK (true);


--
-- Name: movimentacoes movimentacoes_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_select ON public.movimentacoes FOR SELECT TO authenticated USING (true);


--
-- Name: movimentacoes movimentacoes_select_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_select_all ON public.movimentacoes FOR SELECT USING (true);


--
-- Name: movimentacoes movimentacoes_update_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY movimentacoes_update_all ON public.movimentacoes FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: processos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.processos ENABLE ROW LEVEL SECURITY;

--
-- Name: processos processos_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_delete ON public.processos FOR DELETE TO authenticated USING (public.has_role(ARRAY['master'::text, 'admin'::text]));


--
-- Name: processos processos_delete_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_delete_all ON public.processos FOR DELETE USING (true);


--
-- Name: processos processos_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_insert ON public.processos FOR INSERT TO authenticated WITH CHECK (public.has_role(ARRAY['master'::text, 'admin'::text, 'arquivista'::text, 'protocolo'::text]));


--
-- Name: processos processos_insert_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_insert_all ON public.processos FOR INSERT WITH CHECK (true);


--
-- Name: processos processos_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_select ON public.processos FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: processos processos_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_update ON public.processos FOR UPDATE TO authenticated USING (public.has_role(ARRAY['master'::text, 'admin'::text, 'arquivista'::text, 'protocolo'::text]));


--
-- Name: processos processos_update_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY processos_update_all ON public.processos FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_insert_self; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_insert_self ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: profiles profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (((auth.uid() = id) OR public.has_role(ARRAY['master'::text, 'admin'::text])));


--
-- Name: profiles profiles_update_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_update_admin ON public.profiles FOR UPDATE USING (((auth.uid() = id) OR public.has_role(ARRAY['master'::text, 'admin'::text])));


--
-- Name: profiles protect_master_profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY protect_master_profile ON public.profiles FOR UPDATE USING (((email <> 'master@sistema.com'::text) OR (auth.uid() = id)));


--
-- Name: ufs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ufs ENABLE ROW LEVEL SECURITY;

--
-- Name: ufs ufs_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ufs_select ON public.ufs FOR SELECT TO authenticated USING (true);


--
-- Name: unidades_arquivo; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.unidades_arquivo ENABLE ROW LEVEL SECURITY;

--
-- Name: unidades_arquivo unidades_arquivo_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY unidades_arquivo_all ON public.unidades_arquivo TO authenticated USING (true) WITH CHECK ((auth.uid() IS NOT NULL));


--
-- Name: unidades_arquivo unidades_arquivo_delete_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY unidades_arquivo_delete_all ON public.unidades_arquivo FOR DELETE USING (true);


--
-- Name: unidades_arquivo unidades_arquivo_insert_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY unidades_arquivo_insert_all ON public.unidades_arquivo FOR INSERT WITH CHECK (true);


--
-- Name: unidades_arquivo unidades_arquivo_select_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY unidades_arquivo_select_all ON public.unidades_arquivo FOR SELECT USING (true);


--
-- Name: unidades_arquivo unidades_arquivo_update_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY unidades_arquivo_update_all ON public.unidades_arquivo FOR UPDATE USING (true);


--
-- Name: user_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_sessions user_sessions_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_sessions_select_own ON public.user_sessions FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- PostgreSQL database dump complete
--

\unrestrict ToPf7jLS75VpBZvBjTovfNovrSwOOA5n8JjfbD0KhtEdBkSaqED3I76eVRbRjOk

