import { useState, useMemo, useCallback, memo, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Plus, 
  Search, 
  FileDown, 
  FileSpreadsheet, 
  ChevronLeft, 
  ChevronRight,
  MoreHorizontal,
  Eye,
  Edit,
  Archive,
  AlertCircle
} from "lucide-react";
// Clean up duplicate imports
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProcessos, ProcessoFilters } from "@/hooks/use-processos";
import { useAuth } from "@/hooks/use-auth";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";

import { RouteError } from "@/components/RouteError";

export const Route = createFileRoute("/_authenticated/processos/")({
  validateSearch: (search: Record<string, unknown>) => ({
    searchTerm: (search.searchTerm as string) || undefined,
  }),
  component: ProcessosList,
  errorComponent: RouteError,
});

const QUICK_FILTERS = [
  { id: "all", label: "Todos" },
  { id: "validos", label: "Registros Válidos" },
  { id: "retirados", label: "Retirados" },
  { id: "em_atraso", label: "Em Atraso" },
  { id: "localizacao_incompleta", label: "Sem Localização" },
  { id: "sem_caixa", label: "Sem Caixa" },
  { id: "recentes", label: "Recentes" },
  { id: "sem_anexos", label: "Sem Anexos" },
];

function ProcessosList() {
  const queryClient = useQueryClient();
  const searchParams = Route.useSearch() as any;
  const [searchTerm, setSearchTerm] = useState(searchParams?.searchTerm || "");
  const [quickFilter, setQuickFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const { permissions } = useAuth();
  const navigate = useNavigate();
  const pageSize = 10;
  
  const debouncedSearch = useDebounce(searchTerm, 400);

  const filters = useMemo<ProcessoFilters>(() => ({
    searchTerm: debouncedSearch || undefined,
    quick: quickFilter === "all" ? undefined : (quickFilter as any),
  }), [debouncedSearch, quickFilter]);

  const { data, isLoading, refetch } = useProcessos(filters, page, pageSize);

  useEffect(() => {
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'processos' },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refetch]);



  const totalPages = data?.count ? Math.ceil(data.count / pageSize) : 0;

  const formatStatus = (status: string) => {
    const variants: Record<string, string> = {
      cadastrado: "bg-blue-100 text-blue-700",
      tramitacao: "bg-amber-100 text-amber-700",
      arquivado: "bg-emerald-100 text-emerald-700",
      extraviado: "bg-red-100 text-red-700",
    };
    return cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest", variants[status] || "bg-slate-100 text-slate-700");
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-2">
            Lista de Processos
            <Badge variant="secondary" className="ml-2 font-black text-primary">
              {data?.count || 0}
            </Badge>
          </h1>
          <p className="text-muted-foreground font-medium text-sm">Gerencie o acervo documental do município</p>
        </div>
        {permissions.canCreateProcess && (
          <Button asChild className="rounded-xl font-black uppercase tracking-widest gap-2 shadow-soft hover:shadow-premium transition-all">
            <Link to="/processos/novo">
              <Plus className="h-4 w-4" />
              Novo Processo
            </Link>
          </Button>
        )}
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-gold border-2 border-gold/60 space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por número, ano ou assunto..." 
              className="pl-11 h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white transition-all"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {permissions?.canExportData && (
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              className="h-12 rounded-xl px-4 gap-2 font-bold uppercase tracking-widest text-xs"
              onClick={() => data?.data && exportToPDF(data.data, ['numero_processo', 'ano', 'assunto', 'status'], 'Lista de Processos', 'processos')}
            >
              <FileDown className="h-4 w-4" />
              PDF
            </Button>
            <Button 
              variant="outline" 
              className="h-12 rounded-xl px-4 gap-2 font-bold uppercase tracking-widest text-xs"
              onClick={() => data?.data && exportToExcel(data.data, 'processos')}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </Button>
          </div>
          )}
        </div>

        {/* Quick Filters */}
        <div className="flex flex-wrap gap-2">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                setQuickFilter(f.id);
                setPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.15em] transition-all border",
                quickFilter === f.id
                  ? "bg-primary border-primary text-white shadow-soft"
                  : "bg-white border-slate-200 text-slate-500 hover:border-primary/50 hover:text-primary"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <ScrollArea className="h-full max-h-[600px] w-full rounded-2xl border border-slate-100">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">ID Arquivo</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Número/Ano</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground hidden sm:table-cell">Assunto</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Status</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground hidden sm:table-cell">Localização</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-6 py-4"><Skeleton className="h-8 w-full" /></td></tr>
                ))
              ) : data?.data && data.data.length > 0 ? (
                data.data.map((p: any) => (
                  <tr key={p.id} className="hover:bg-primary-soft/30 transition-colors group">
                    <td className="px-6 py-4">
                      <span className="text-xs font-black text-slate-400">#{p.id_arquivo || "---"}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-black text-foreground">{p.numero_processo}/{p.ano}</span>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">{p.tipo_processo}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 hidden sm:table-cell">
                      <p className="text-xs font-bold text-slate-600 line-clamp-1 max-w-[200px]">{p.assunto || "Sem assunto"}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={formatStatus(p.status || "cadastrado")}>{p.status}</span>
                    </td>
                    <td className="px-6 py-4 hidden sm:table-cell">
                      <div className="flex items-center gap-2">
                        <Archive className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                          {p.codigo_localizacao_auto || "NÃO DEF."}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 rounded-lg hover:bg-white hover:shadow-soft transition-all"
                          onClick={() => navigate({ to: `/processos/${p.id}` as any })}
                        >
                          <Eye className="h-4 w-4 text-slate-400" />
                        </Button>
                        {permissions.canCreateProcess && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <MoreHorizontal className="h-4 w-4 text-slate-400" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl border-slate-100 shadow-premium">
                            <DropdownMenuItem 
                              className="text-xs font-bold uppercase tracking-widest gap-2" 
                              onClick={() => {
                                if (p.status?.toLowerCase() === "retirado") {
                                  toast.error("Processo bloqueado", { 
                                    description: "Não é possível editar este processo pois ele está com status de RETIRADO.",
                                    icon: <AlertCircle className="w-5 h-5 text-destructive" />
                                  });
                                  return;
                                }
                                navigate({ to: `/processos/${p.id}` as any });
                              }}
                            >
                              <Edit className="h-3.5 w-3.5" /> Editar
                            </DropdownMenuItem>

                          </DropdownMenuContent>
                        </DropdownMenu>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm font-medium text-muted-foreground italic">
                    Nenhum processo encontrado com os filtros atuais.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollArea>

        {/* Pagination */}
        {data && (data.count ?? 0) > 0 && (
          <div className="flex items-center justify-between border-t border-slate-50 pt-6">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
              Mostrando {Math.min(data.data?.length || 0, pageSize)} de {data.count} resultados
            </p>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="icon" 
                disabled={page === 1}
                onClick={() => setPage(p => p - 1)}
                className="h-10 w-10 rounded-xl"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-1 px-4 text-xs font-black text-foreground">
                {page} / {totalPages}
              </div>
              <Button 
                variant="outline" 
                size="icon" 
                disabled={page === totalPages}
                onClick={() => setPage(p => p + 1)}
                className="h-10 w-10 rounded-xl"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>

  );
}
