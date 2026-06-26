import { supabase } from "@/integrations/supabase/client";

export const SettingsService = {
  async getBranding() {
    const { data, error } = await supabase
      .from("app_settings")
      .select("*")
      .eq("key", "branding")
      .maybeSingle();

    if (error) {
      console.error("Error fetching branding:", error);
      return {
        org_name: "PREFEITURA MUNICIPAL",
        subtitle: "PREFEITURA MUNICÍPAL DE TRINDADE",
        logo_url: null,
        system_name: "SGAM"
      };
    }

    const defaultBranding = {
      org_name: "PREFEITURA MUNICIPAL",
      subtitle: "PREFEITURA MUNICÍPAL DE TRINDADE",
      logo_url: null,
      system_name: "SGAM"
    };

    if (!data) return defaultBranding;
    return { ...defaultBranding, ...(data.value as any) };
  },

  async updateBranding(value: any) {
    const { error } = await supabase
      .from("app_settings")
      .upsert({ key: "branding", value });
    if (error) throw error;
  },

  async getDynamicConfigs() {
    const { data, error } = await supabase
      .from("app_settings")
      .select("*")
      .in("key", ["secretarias", "tipos_processo", "setores_arquivo", "status_personalizados", "setores_responsaveis"]);

    const defaults = {
      secretarias: ["FEMBOM", "FUNDEB", "FUNDO DE PREVIDENCIA DE TRINDADE", "FUNDO MUNIC DOS DIREITOS DA CRIANCA E ADOLESCENTE", "FUNDO MUNICIPAL DE ASSISTENCIA SOCIAL", "FUNDO MUNICIPAL DE CULTURA DE TRINDADE - FMCT", "FUNDO MUNICIPAL DE EDUCAÇÃO - FME", "FUNDO MUNICIPAL DE SAUDE", "PODER EXECUTIVO", "PROCON"],
      tipos_processo: ["Administrativo", "Financeiro", "Recursos Humanos", "Licitação"],
      setores_arquivo: ["Setor A", "Setor B", "Setor C"],
      status_personalizados: ["Em Triagem", "Aguardando Parecer"],
      // Mapa { [estrutura física]: responsável } usado para vincular o responsável automaticamente
      setores_responsaveis: {} as Record<string, string>,
    };

    if (error) {
      console.error("Error fetching dynamic configs:", error);
      return defaults;
    }

    const configs = { ...defaults };

    data?.forEach(item => {
      if (item.key in configs) {
        (configs as any)[item.key] = item.value as any;
      }
    });

    return configs;
  },

  async updateConfig(key: string, value: string[]) {
    const { error } = await supabase.from("app_settings").upsert({ key, value });
    if (error) throw error;
  },

  async getDashboardStats(periodo: string) {
    const dias = periodo === "all" ? 0 : parseInt(periodo);
    const { data, error } = await supabase.rpc('get_dashboard_stats', { 
      p_periodo_dias: dias 
    });
    if (error) throw error;
    return data as any;
  }
};

