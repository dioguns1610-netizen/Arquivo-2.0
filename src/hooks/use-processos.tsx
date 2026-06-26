import { useQuery } from "@tanstack/react-query";
import { ProcessoService } from "@/services/processoService";

export interface ProcessoFilters {
  searchTerm?: string;
  status?: string;
  status_arquivo_fisico?: string;
  secretaria_empenho?: string;
  setor_arquivo?: string;
  caixa?: string;
  fileira?: string;
  sala_galpao?: string;
  entidade_id?: string;
  data_inicio?: string;
  data_fim?: string;
  quick?:
    | "retirados"
    | "em_atraso"
    | "localizacao_incompleta"
    | "sem_caixa"
    | "recentes"
    | "sem_anexos"
    | "validos";
}

export function useProcessos(filters: ProcessoFilters, page = 1, pageSize = 10) {
  return useQuery({
    queryKey: ["processos", filters, page, pageSize],
    queryFn: () => ProcessoService.getProcessos(filters, page, pageSize),
    // 1 minuto — Realtime invalida quando há mudanças em tempo real
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}
