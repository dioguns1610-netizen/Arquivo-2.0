import { memo, useState, useMemo, useCallback, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { 
  ArrowLeftRight, 
  Plus, 
  Search, 
  Filter, 
  FileDown, 
  FileSpreadsheet, 
  ChevronLeft, 
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  MoreHorizontal,
  RotateCcw,
  CalendarDays,
  FileText
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMovimentacoes, useMovimentacoesStats, MovimentacaoFilters } from "@/hooks/use-movimentacoes";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { generateWithdrawalTerm, generateReturnTerm } from "@/lib/pdf-utils";
import { WithdrawalModal } from "@/components/WithdrawalModal";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { ReturnModal } from "@/components/ReturnModal";
import { ExtensionModal } from "@/components/ExtensionModal";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";

import { RouteError } from "@/components/RouteError";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/movimentacoes")({
  component: MovimentacoesPage,
  errorComponent: RouteError,
});

function MovimentacoesPage() {
  const { permissions } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [quickFilter, setQuickFilter] = useState<string>("all");
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [extensionMov, setExtensionMov] = useState<any>(null);
  const queryClient = useQueryClient();

  // Realtime: atualizar lista ao registrar movimentações em outros terminais
  useEffect(() => {
    const channel = supabase
      .channel("movimentacoes-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "movimentacoes" }, () => {
        queryClient.invalidateQueries({ queryKey: ["movimentacoes"] });
        queryClient.invalidateQueries({ queryKey: ["movimentacoes-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);
  const pageSize = 10;

  const filters = useMemo<MovimentacaoFilters>(() => ({
    searchTerm: searchTerm || undefined,
    quick: quickFilter === "all" ? undefined : (quickFilter as any),
  }), [searchTerm, quickFilter]);

  const { data, isLoading, refetch } = useMovimentacoes(filters, page, pageSize);
  const { data: stats, isLoading: isStatsLoading, refetch: refetchStats } = useMovimentacoesStats();

  const handleSuccess = () => {
    refetch();
    refetchStats();
  };

  const totalPages = Math.ceil((data?.count || 0) / pageSize);

  const formatStatus = (mov: any) => {
    if (mov.data_devolucao) return { label: "CONCLUÍDO", class: "bg-emerald-100 text-emerald-700" };
    const isLate = new Date(mov.data_prevista_devolucao) < new Date();
    if (isLate) return { label: "EM ATRASO", class: "bg-red-100 text-red-700 animate-pulse" };
    return { label: "ATIVO", class: "bg-blue-100 text-blue-700" };
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-2">
            Retirada e Devolução
            <Badge variant="secondary" className="ml-2 font-black text-primary">
              {data?.count || 0}
            </Badge>
          </h1>
          <p className="text-muted-foreground font-medium text-sm">Controle de circulação de processos físicos</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => setIsReturnOpen(true)}
            className="rounded-xl font-black uppercase tracking-widest gap-2 h-11 border-primary/20 text-primary hover:bg-primary-soft"
          >
            <RotateCcw className="h-4 w-4" /> Registrar Devolução
          </Button>
          <Button 
            onClick={() => setIsWithdrawalOpen(true)}
            className="rounded-xl font-black uppercase tracking-widest gap-2 h-11 shadow-soft hover:shadow-premium transition-all"
          >
            <Plus className="h-4 w-4" /> Registrar Retirada
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Retiradas Ativas", val: stats?.retiradasAtivas, color: "text-blue-600", icon: ArrowLeftRight },
          { label: "Em Atraso", val: stats?.emAtraso, color: "text-red-600", icon: AlertTriangle },
          { label: "Devolvidos Hoje", val: stats?.devolvidosHoje, color: "text-emerald-600", icon: CheckCircle2 },
          { label: "Total do Período", val: data?.count || 0, color: "text-slate-600", icon: History },
        ].map((stat, i) => (
          <div key={i} className="bg-card p-6 rounded-2xl shadow-gold border-2 border-gold/60">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{stat.label}</p>
              <stat.icon className={cn("h-4 w-4", stat.color)} />
            </div>
            <p className={cn("text-2xl font-black", stat.color)}>
              {isStatsLoading ? <Skeleton className="h-8 w-12" /> : stat.val}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-gold border-2 border-gold/60 space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por número do processo..." 
              className="pl-11 h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              className="h-12 rounded-xl px-4 gap-2 font-bold uppercase tracking-widest text-xs"
              onClick={() => data?.data && exportToPDF(data.data, ['tipo_movimentacao', 'secretaria_solicitante', 'servidor_retirou', 'data_retirada'], 'Movimentações', 'movimentacoes')}
            >
              <FileDown className="h-4 w-4" /> Exportar PDF
            </Button>
            <Button 
              variant="outline" 
              className="h-12 rounded-xl px-4 gap-2 font-bold uppercase tracking-widest text-xs"
              onClick={() => data?.data && exportToExcel(data.data, 'movimentacoes')}
            >
              <FileSpreadsheet className="h-4 w-4" /> Exportar Excel
            </Button>
          </div>
        </div>

        {/* Quick Filters */}
        <div className="flex gap-2 border-b border-slate-50 pb-4">
          {[
            { id: "all", label: "Todas" },
            { id: "retirados", label: "Retiradas Ativas" },
            { id: "em_atraso", label: "Em Atraso" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setQuickFilter(f.id)}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                quickFilter === f.id ? "bg-primary text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Data</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Processo</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tipo</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Secretaria / Servidor</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Prazo</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array(3).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={7} className="px-6 py-8"><Skeleton className="h-6 w-full" /></td></tr>
                ))
              ) : data?.data?.map((mov) => {
                const status = formatStatus(mov);
                return (
                  <tr key={mov.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-black">{mov.created_at ? format(new Date(mov.created_at), "dd/MM/yy") : "---"}</span>
                        <span className="text-[9px] font-bold text-slate-400">{mov.created_at ? format(new Date(mov.created_at), "HH:mm") : "---"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Link to={`/processos/${mov.processo_id}` as any} className="text-xs font-black text-primary hover:underline flex items-center gap-1">
                        <FileText className="h-3 w-3" />
                        {mov.processos?.numero_processo}/{mov.processos?.ano}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <Badge className={cn("text-[9px] font-black", mov.tipo_movimentacao === "Retirada" ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700")}>
                        {mov.tipo_movimentacao.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-slate-700 truncate max-w-[150px]">{mov.secretaria_solicitante}</span>
                        <span className="text-[10px] font-medium text-slate-400 truncate">{mov.servidor_retirou}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                        <CalendarDays className="h-3 w-3" />
                        {mov.data_prevista_devolucao ? format(new Date(mov.data_prevista_devolucao), "dd/MM/yy") : "---"}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="secondary" className={cn("text-[9px] font-black border-none", status.class)}>
                        {status.label}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-1">
                        {permissions?.canManageMovements && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <MoreHorizontal className="h-4 w-4 text-slate-400" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-2xl shadow-premium p-1.5 min-w-[180px]">
                            {!mov.data_devolucao && (
                              <DropdownMenuItem 
                                className="text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer text-emerald-600 focus:text-emerald-700 focus:bg-emerald-50"
                                onClick={() => {
                                  // This is a shortcut to open return modal with this process pre-selected
                                  // For now just opening the modal
                                  setIsReturnOpen(true);
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Registrar Devolução
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem 
                              className="text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
                              onClick={() => mov.tipo_movimentacao === "Retirada" ? generateWithdrawalTerm(mov) : generateReturnTerm(mov)}
                            >
                              <FileDown className="h-3.5 w-3.5" /> Termo em PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
                              onClick={() => setExtensionMov(mov)}
                            >
                              <Clock className="h-3.5 w-3.5" /> Estender Prazo
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && typeof data.count === 'number' && data.count > 0 && (
          <div className="flex items-center justify-between border-t border-slate-50 pt-6">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest italic">
              Exibindo {data.data?.length} de {data.count} registros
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

      <WithdrawalModal 
        open={isWithdrawalOpen} 
        onOpenChange={setIsWithdrawalOpen} 
        onSuccess={handleSuccess} 
      />
      
      <ReturnModal 
        open={isReturnOpen} 
        onOpenChange={setIsReturnOpen} 
        onSuccess={handleSuccess} 
      />

      <ExtensionModal
        open={!!extensionMov}
        onOpenChange={(open: boolean) => !open && setExtensionMov(null)}
        movimentacao={extensionMov}
        onSuccess={handleSuccess}
      />
    </div>
  );
}
