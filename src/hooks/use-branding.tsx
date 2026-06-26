import { useQuery } from "@tanstack/react-query";
import { SettingsService } from "@/services/settingsService";

export interface BrandingData {
  org_name: string;
  subtitle: string;
  logo_url: string | null;
  system_name: string;
}

export function useBranding() {
  return useQuery({
    queryKey: ["branding"],
    queryFn: () => SettingsService.getBranding(),
    staleTime: 60 * 60 * 1000, // 1 hour for branding as it changes rarely
    gcTime: 24 * 60 * 60 * 1000, // 24 hours in cache
  });
}


