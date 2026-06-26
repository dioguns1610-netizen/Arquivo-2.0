import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { startOfDay, endOfDay } from "date-fns";

export interface RelatorioFilters {
  data_inicio?: Date;
  data_fim?: Date;
  status?: string[];
  tipo_processo?: string;
  secretaria_empenho?: string;
}

interface RelatorioStatsResult {
  total: number;
  arquivados: number;
  emTramitacao: number;
  retirados: number;
  extraviados: number;
  digitalizados: number;
  porStatus: Array<{ name: string; value: number }>;
  porSecretaria: Array<{ name: string; value: number }>;
  porTipo: Array<{ name: string; value: number }>;
  porMes: Array<{ name: string; value: number }>;
}

export function useRelatorios(filters: RelatorioFilters) {
  return useQuery({
    queryKey: ["relatorios", filters],
    queryFn: async () => {
      // Usa RPC para agregar no banco, eliminando full table scan no cliente
      const { data, error } = await supabase.rpc("get_relatorio_stats", {
        p_data_inicio: filters.data_inicio
          ? startOfDay(filters.data_inicio).toISOString()
          : null,
        p_data_fim: filters.data_fim
          ? endOfDay(filters.data_fim).toISOString()
          : null,
        p_status:
          filters.status && filters.status.length > 0 ? filters.status : null,
        p_tipo_processo:
          filters.tipo_processo && filters.tipo_processo !== "all"
            ? filters.tipo_processo
            : null,
        p_secretaria:
          filters.secretaria_empenho && filters.secretaria_empenho !== "all"
            ? filters.secretaria_empenho
            : null,
      });

      if (error) throw error;

      const stats = data as RelatorioStatsResult;
      const total = stats.total ?? 0;
      const digitalizados = stats.digitalizados ?? 0;
      const percentDigitalizados = total > 0 ? (digitalizados / total) * 100 : 0;

      return {
        totais: {
          total,
          arquivados: stats.arquivados ?? 0,
          emTramitacao: stats.emTramitacao ?? 0,
          retirados: stats.retirados ?? 0,
          extraviados: stats.extraviados ?? 0,
          digitalizados: percentDigitalizados,
        },
        porStatus: stats.porStatus ?? [],
        porSecretaria: stats.porSecretaria ?? [],
        porTipo: stats.porTipo ?? [],
        porMes: stats.porMes ?? [],
        processos: [],
      };
    },
    staleTime: 10 * 60 * 1000,
  });
}
