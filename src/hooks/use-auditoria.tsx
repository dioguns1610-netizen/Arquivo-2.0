import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { subDays, startOfDay, format } from "date-fns";

export interface AuditoriaFilters {
  searchTerm?: string;
  tabela?: string;
  action?: string;
  periodo?: 'hoje' | '7dias' | '30dias' | 'all';
  severity?: 'SUCESSO' | 'AVISO' | 'FALHA' | 'CRÍTICO';
}

export const getSeverity = (action: string) => {
  const a = action.toLowerCase();
  if (a.includes('delete') || a.includes('exclus') || a.includes('critical')) return 'CRÍTICO';
  if (a.includes('erro') || a.includes('falha') || a.includes('fail')) return 'FALHA';
  if (a.includes('update') || a.includes('edit') || a.includes('alter')) return 'AVISO';
  return 'SUCESSO';
};

export function useAuditoria(filters: AuditoriaFilters, page = 1, pageSize = 10) {
  return useQuery({
    queryKey: ["auditoria-logs", filters, page, pageSize],
    queryFn: async () => {
      let query = supabase
        .from("audit_logs")
        .select("*", { count: "exact" });

      if (filters.searchTerm) {
        query = query.or(`user_name.ilike.%${filters.searchTerm}%,email.ilike.%${filters.searchTerm}%`);
      }
      if (filters.tabela) query = query.eq("tabela", filters.tabela);
      if (filters.action) query = query.eq("action", filters.action);

      if (filters.periodo && filters.periodo !== 'all') {
        let days = 0;
        if (filters.periodo === 'hoje') days = 0;
        else if (filters.periodo === '7dias') days = 7;
        else if (filters.periodo === '30dias') days = 30;
        
        const startDate = startOfDay(subDays(new Date(), days));
        query = query.gte("created_at", startDate.toISOString());
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) throw error;

      let filteredData = data || [];
      if (filters.severity) {
        filteredData = filteredData.filter(log => getSeverity(log.action) === filters.severity);
      }

      return { data: filteredData, count };
    },
    staleTime: 5 * 60 * 1000, // 5 minutes for audit logs
  });
}

export function useAuditoriaStats() {
  return useQuery({
    queryKey: ["auditoria-stats"],
    queryFn: async () => {
      const thirtyDaysAgo = startOfDay(subDays(new Date(), 30));
      
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .gte("created_at", thirtyDaysAgo.toISOString());

      if (error) throw error;

      const stats = {
        total: data.length,
        criacao: 0,
        edicao: 0,
        critico: 0,
        porModulo: {} as Record<string, number>,
        porAcao: {} as Record<string, number>,
        porDia: {} as Record<string, number>,
        topUsers: {} as Record<string, number>
      };

      data.forEach(log => {
        const severity = getSeverity(log.action);
        const action = log.action.toUpperCase();
        
        if (action.includes('INSERT') || action.includes('CREATE')) stats.criacao++;
        if (action.includes('UPDATE') || action.includes('EDIT')) stats.edicao++;
        if (severity === 'CRÍTICO' || severity === 'FALHA') stats.critico++;

        const modulo = log.tabela || 'SISTEMA';
        stats.porModulo[modulo] = (stats.porModulo[modulo] || 0) + 1;
        
        const actionType = log.action.split('_')[0] || log.action;
        stats.porAcao[actionType] = (stats.porAcao[actionType] || 0) + 1;

        const day = log.created_at ? format(new Date(log.created_at), 'dd/MM') : '??/??';
        stats.porDia[day] = (stats.porDia[day] || 0) + 1;

        const user = log.user_name || log.email || 'Anônimo';
        stats.topUsers[user] = (stats.topUsers[user] || 0) + 1;
      });

      return {
        total: stats.total,
        criacao: stats.criacao,
        edicao: stats.edicao,
        critico: stats.critico,
        porModulo: Object.entries(stats.porModulo).map(([name, value]) => ({ name, value })),
        porAcao: Object.entries(stats.porAcao).map(([name, value]) => ({ name, value })),
        porDia: Object.entries(stats.porDia).map(([name, value]) => ({ name, value })),
        topUsers: Object.entries(stats.topUsers)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 5)
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}
