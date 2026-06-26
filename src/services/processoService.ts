import { supabase } from "@/integrations/supabase/client";
import { UserRole } from "@/lib/auth-utils";

export const ProcessoService = {
  async getProcessos(filters: any, page = 1, pageSize = 10) {
    // Filtro "sem_anexos" é resolvido inteiramente no banco via RPC,
    // evitando trazer todos os processo_id para o cliente.
    if (filters.quick === "sem_anexos") {
      const { data, error } = await supabase.rpc("get_processos_sem_anexos", {
        p_search: filters.searchTerm || null,
        p_status: filters.status || null,
        p_status_arquivo_fisico: filters.status_arquivo_fisico || null,
        p_secretaria_empenho: filters.secretaria_empenho || null,
        p_setor_arquivo: filters.setor_arquivo || null,
        p_caixa: filters.caixa || null,
        p_fileira: filters.fileira || null,
        p_sala_galpao: filters.sala_galpao || null,
        p_entidade_id: filters.entidade_id || null,
        p_data_inicio: filters.data_inicio || null,
        p_data_fim: filters.data_fim || null,
        p_page: page,
        p_page_size: pageSize,
      });
      if (error) throw error;
      const result = data as any;
      return { data: result?.data || [], count: result?.count || 0 };
    }

    // Only select required columns for performance on list view
    const selectColumns = "id, id_arquivo, numero_processo, ano, assunto, status, tipo_processo, codigo_localizacao_auto, created_at";
    
    
    let query = supabase
      .from("processos")
      .select(`
        ${selectColumns},
        entidades (nome_razao_social)
      `, { count: "exact" })
      .is("deleted_at", null);

    if (filters.searchTerm) {
      const isNumeric = /^\d+$/.test(filters.searchTerm);
      if (isNumeric) {
        query = query.or(`numero_processo.ilike.%${filters.searchTerm}%,assunto.ilike.%${filters.searchTerm}%,ano.eq.${filters.searchTerm},id_arquivo.eq.${filters.searchTerm},id_legado.ilike.%${filters.searchTerm}%`);
      } else {
        query = query.or(`numero_processo.ilike.%${filters.searchTerm}%,assunto.ilike.%${filters.searchTerm}%,secretaria_empenho.ilike.%${filters.searchTerm}%,id_legado.ilike.%${filters.searchTerm}%`);
      }
    }

    if (filters.status) query = query.eq("status", filters.status);
    if (filters.status_arquivo_fisico) query = query.eq("status_arquivo_fisico", filters.status_arquivo_fisico);
    if (filters.secretaria_empenho) query = query.eq("secretaria_empenho", filters.secretaria_empenho);
    if (filters.setor_arquivo) query = query.eq("setor_arquivo", filters.setor_arquivo);
    if (filters.caixa) query = query.eq("caixa", filters.caixa);
    if (filters.fileira) query = query.eq("fileira", filters.fileira);
    if (filters.sala_galpao) query = query.eq("sala_galpao", filters.sala_galpao);
    if (filters.entidade_id) query = query.eq("entidade_id", filters.entidade_id);
    
    if (filters.data_inicio) query = query.gte("created_at", filters.data_inicio);
    if (filters.data_fim) query = query.lte("created_at", filters.data_fim);

    if (filters.quick) {
      switch (filters.quick) {
        case "retirados":
          query = query.eq("status_arquivo_fisico", "retirado");
          break;
        case "em_atraso":
          query = query.eq("status", "atrasado");
          break;
        case "localizacao_incompleta":
          query = query.or("sala_galpao.is.null,fileira.is.null,estante.is.null");
          break;
        case "sem_caixa":
          query = query.is("caixa", null);
          break;
        case "recentes":
          query = query.order("created_at", { ascending: false });
          break;
        case "validos":
          // Exibe apenas processos que não foram deletados e que têm os dados mínimos necessários
          // Já filtramos deleted_at no início da query.
          // O filtro "validos" pode ser usado para remover registros incompletos se necessário.
          // Por enquanto, apenas removemos arquivados/extraviados conforme a lógica original.
          query = query.not("status", "in", '("arquivado", "extraviado")');
          break;
        // "sem_anexos" é tratado antecipadamente via RPC (ver início da função).

      }
    }

    if (filters.quick !== "recentes") {
      query = query.order("created_at", { ascending: false });
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;
    if (error) throw error;
    return { data, count };
  },

  async getProcessoById(id: string) {
    const [processoRes, documentosRes, movimentacoesRes, historicoRes] = await Promise.all([
      supabase
        .from("processos")
        .select(`
          *,
          entidades (nome_razao_social, documento, email, telefone, cidade, uf),
          profiles!processos_created_by_fkey (full_name)
        `)
        .eq("id", id)
        .single(),
      supabase
        .from("documentos")
        .select("*")
        .eq("processo_id", id),
      supabase
        .from("movimentacoes")
        .select(`
          *,
          profiles:registrado_por_retirada (full_name)
        `)
        .eq("processo_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("historico_alteracoes")
        .select("*")
        .eq("processo_id", id)
        .order("created_at", { ascending: false })
    ]);

    if (processoRes.error) throw processoRes.error;

    return {
      processo: processoRes.data,
      documentos: documentosRes.data || [],
      movimentacoes: movimentacoesRes.data || [],
      historico: historicoRes.data || []
    };
  }
};
