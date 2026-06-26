import { useQuery } from "@tanstack/react-query";
import { SettingsService } from "@/services/settingsService";

export interface DynamicConfigs {
  secretarias: string[];
  tipos_processo: string[];
  setores_arquivo: string[];
  status_personalizados: string[];
  setores_responsaveis: Record<string, string>;
}

export function useConfiguracoesDinamicas() {
  return useQuery({
    queryKey: ["configuracoes-dinamicas"],
    queryFn: () => SettingsService.getDynamicConfigs(),
    staleTime: 10 * 60 * 1000,
  });
}
