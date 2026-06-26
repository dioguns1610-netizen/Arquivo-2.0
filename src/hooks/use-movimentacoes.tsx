import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface MovimentacaoFilters {
  searchTerm?: string;
  tipo?: 'Retirada' | 'Devolução';
  status?: string;
  secretaria?: string;
  servidor?: string;
  data_inicio?: string;
  data_fim?: string;
  quick?: 'retirados' | 'em_atraso';
}

export function useMovimentacoes(filters: MovimentacaoFilters, page = 1, pageSize = 10) {
  return useQuery({
    queryKey: ["movimentacoes", filters, page, pageSize],
    staleTime: 30 * 1000,
    gcTime: 2 * 60 * 1000,
    queryFn: async () => {
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      if (filters.searchTerm) {
        const { data: rpcData, error: rpcError } = await supabase.rpc(
          "get_movimentacoes_search",
          { p_search: filters.searchTerm },
        );

        if (rpcError) throw rpcError;

        const items = (rpcData as Array<Record<string, unknown>>) ?? [];

        // Mapear campos corretos da RPC corrigida (data_retirada, observacao)
        const formattedData = items.map((item) => ({
          ...item,
          processos: item["processo_json"],
          registrado_por_retirada_perfil: item["reg_retirada_perfil"],
          registrado_por_devolucao_perfil: item["reg_devolucao_perfil"],
        }));

        const count =
          formattedData.length > 0
            ? Number((items[0] as Record<string, unknown>)["total_count"] ?? 0)
            : 0;

        return { data: formattedData.slice(from, to + 1), count };
      }

      let query = supabase
        .from("movimentacoes")
        .select(
          `
          *,
          processos (id, numero_processo, ano, assunto),
          registrado_por_retirada_perfil:profiles!movimentacoes_registrado_por_retirada_fkey (full_name),
          registrado_por_devolucao_perfil:profiles!movimentacoes_registrado_por_devolucao_fkey (full_name)
        `,
          { count: "exact" },
        );

      if (filters.tipo) query = query.eq("tipo_movimentacao", filters.tipo);
      if (filters.status) query = query.eq("status", filters.status);
      if (filters.secretaria)
        query = query.ilike("secretaria_solicitante", `%${filters.secretaria}%`);
      if (filters.servidor)
        query = query.ilike("servidor_retirou", `%${filters.servidor}%`);
      if (filters.data_inicio)
        query = query.gte("created_at", filters.data_inicio);
      if (filters.data_fim)
        query = query.lte("created_at", filters.data_fim);

      if (filters.quick === "retirados") {
        query = query
          .eq("tipo_movimentacao", "Retirada")
          .is("data_devolucao", null);
      } else if (filters.quick === "em_atraso") {
        query = query
          .eq("tipo_movimentacao", "Retirada")
          .is("data_devolucao", null)
          .lt("data_prevista_devolucao", new Date().toISOString());
      }

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) throw error;
      return { data, count };
    },
  });
}

export function useMovimentacoesStats() {
  return useQuery({
    queryKey: ["movimentacoes-stats"],
    staleTime: 30 * 1000,
    queryFn: async () => {
      const now = new Date().toISOString();
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const [retiradasAtivas, emAtraso, devolvidosHoje] = await Promise.all([
        supabase
          .from("movimentacoes")
          .select("*", { count: "exact", head: true })
          .eq("tipo_movimentacao", "Retirada")
          .is("data_devolucao", null),
        supabase
          .from("movimentacoes")
          .select("*", { count: "exact", head: true })
          .eq("tipo_movimentacao", "Retirada")
          .is("data_devolucao", null)
          .lt("data_prevista_devolucao", now),
        supabase
          .from("movimentacoes")
          .select("*", { count: "exact", head: true })
          .not("data_devolucao", "is", null)
          .gte("data_devolucao", startOfDay.toISOString()),
      ]);

      return {
        retiradasAtivas: retiradasAtivas.count ?? 0,
        emAtraso: emAtraso.count ?? 0,
        devolvidosHoje: devolvidosHoje.count ?? 0,
      };
    },
  });
}
