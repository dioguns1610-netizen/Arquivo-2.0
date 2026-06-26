import { useQuery } from "@tanstack/react-query";
import { SettingsService } from "@/services/settingsService";

export type Periodo = "30" | "90" | "365" | "all";

export function useDashboardStats(periodo: Periodo) {
  return useQuery({
    queryKey: ["dashboard-stats", periodo],
    queryFn: () => SettingsService.getDashboardStats(periodo),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes in cache
  });
}
