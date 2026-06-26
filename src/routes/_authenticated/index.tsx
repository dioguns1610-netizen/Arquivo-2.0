import { memo, useState, useEffect, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Archive,
  CheckCircle2,
  RotateCw,
  AlertCircle,
  FileVideo,
  ArrowRight,
  Plus,
  Search,
  BarChart3,
  ScanLine,
  TrendingUp,
  FileText,
  Clock,
  Star,

  
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useDashboardStats, Periodo } from "@/hooks/use-dashboard-stats";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { logAction } from "@/lib/auth-utils";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { RouteError } from "@/components/RouteError";

export const Route = createFileRoute("/_authenticated/")({
  component: DashboardPage,
  errorComponent: RouteError,
});

const COLORS = ["#3F7D4E", "#C9A227", "#5CA66E", "#8E44AD", "#C0392B"];

const STATUS_META = [
  { key: "inArquivo", label: "No Arquivo", color: "#3F7D4E" },
  { key: "emAnalise", label: "Em Tramitação", color: "#5CA66E" },
  { key: "emAtraso", label: "Em Atraso", color: "#C9A227" },
  { key: "semLocalizacao", label: "Sem Localização", color: "#C0392B" },
  { key: "comAnexo", label: "Digitalizados", color: "#C9A227" },
] as const;

const KPICard = memo(({ title, value, label, icon: Icon, colorClass, glowColor, isLoading }: any) => {
  return (
    <div className="relative mt-6 flex flex-col items-center rounded-2xl border-2 border-gold/60 bg-card px-5 pb-5 pt-9 text-center shadow-gold transition-all duration-300 hover:-translate-y-1">
      {/* Glowing icon badge */}
      <div
        className={cn(
          "absolute -top-6 flex h-14 w-14 items-center justify-center rounded-full text-white ring-4 ring-card",
          colorClass,
        )}
        style={{ boxShadow: `0 0 18px 2px ${glowColor}` }}
      >
        <Icon className="h-6 w-6" />
      </div>

      {isLoading ? (
        <Skeleton className="mt-2 h-9 w-16" />
      ) : (
        <h3 className="text-4xl font-black tracking-tight text-foreground">{value}</h3>
      )}
      <p className="mt-1 text-xs font-black uppercase tracking-widest text-primary">{title}</p>
      <p className="mt-1 text-[11px] font-medium text-muted-foreground">{label}</p>
    </div>
  );
});
KPICard.displayName = "KPICard";

const ChartCard = ({ title, subtitle, children }: any) => (
  <div className="flex flex-col rounded-[24px] border-2 border-gold/60 bg-card p-6 shadow-gold">
    <div className="mb-5">
      <h3 className="font-black uppercase tracking-wider text-primary text-sm">{title}</h3>
      {subtitle && <p className="text-[11px] font-medium text-muted-foreground mt-0.5">{subtitle}</p>}
    </div>
    {children}
  </div>
);

function DashboardPage() {
  const { profile, permissions } = useAuth();
  const [periodo, setPeriodo] = useState<Periodo>("30");
  const { data: stats, isLoading } = useDashboardStats(periodo);
  const queryClient = useQueryClient();

  // Realtime: invalidar dashboard ao registrar movimentações ou atualizar processos
  useEffect(() => {
    const channel = supabase
      .channel("dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "movimentacoes" }, () => {
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "processos" }, () => {
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);



  useEffect(() => {
    logAction({ action: "DASHBOARD_VIEW" });
  }, []);

  const formatBadge = (status: string) => {
    const variants: Record<string, string> = {
      tramitacao: "bg-blue-50 text-blue-600",
      arquivado: "bg-slate-50 text-slate-500",
      retirado: "bg-orange-50 text-orange-600",
      "perdido/extraviado": "bg-red-50 text-red-600",
      Retirada: "bg-orange-50 text-orange-600",
      Devolução: "bg-emerald-50 text-emerald-600",
    };
    return cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest inline-block", variants[status] || "bg-muted text-muted-foreground");
  };

  const statusData = useMemo(() => {
    if (!stats) return [];
    return STATUS_META.map((m) => ({
      name: m.label,
      value: Number(stats[m.key] || 0),
      color: m.color,
    })).filter((d) => d.value > 0);
  }, [stats]);

  const statusTotal = useMemo(
    () => statusData.reduce((acc, d) => acc + d.value, 0),
    [statusData]
  );

  const movFiltradas = useMemo(() => {
    return (stats?.recentesMov as any[] | undefined) ?? [];
  }, [stats]);


  const atrasos = useMemo(() => {
    if (!stats?.recentesMov) return [];
    return (stats.recentesMov as any[])
      .filter((m) => m.tipo_movimentacao === "Retirada" && !m.data_devolucao)
      .slice(0, 5);
  }, [stats]);


  const diasAtraso = (prevista?: string) => {
    if (!prevista) return 0;
    const diff = Math.floor((Date.now() - new Date(prevista).getTime()) / 86400000);
    return diff > 0 ? diff : 0;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Banner institucional */}
      <div className="relative overflow-hidden rounded-[24px] border-2 border-gold/60 bg-gradient-to-r from-[oklch(0.95_0.03_92)] to-[oklch(0.92_0.05_88)] p-6 shadow-gold">
        <div className="pointer-events-none absolute inset-y-0 right-0 flex select-none items-center gap-2 pr-6 text-gold/30">
          <Star className="h-10 w-10" />
          <Star className="h-16 w-16" />
          <Star className="h-10 w-10" />
        </div>
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-primary md:text-3xl">
              Olá, {profile?.full_name?.split(" ")[0] || "Usuário"}!
            </h1>
            <p className="text-sm font-medium text-muted-foreground">Painel de gestão do acervo SGAM</p>
            <span className="mt-3 inline-block rounded-full border border-gold/60 bg-gold-soft px-3 py-1 text-[10px] font-black uppercase tracking-[0.25em] text-primary">
              Fundado em 1920
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap text-xs font-bold uppercase tracking-widest text-muted-foreground">Período:</span>
            <Select value={periodo} onValueChange={(v) => setPeriodo(v as Periodo)}>
              <SelectTrigger className="h-10 w-[180px] rounded-full border-gold/50 text-xs font-bold uppercase tracking-widest shadow-sm">
                <SelectValue placeholder="Selecione o período" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border">
                <SelectItem value="all" className="text-xs font-bold uppercase tracking-widest">Todo o período</SelectItem>
                <SelectItem value="30" className="text-xs font-bold uppercase tracking-widest">Últimos 30 dias</SelectItem>
                <SelectItem value="90" className="text-xs font-bold uppercase tracking-widest">Últimos 90 dias</SelectItem>
                <SelectItem value="365" className="text-xs font-bold uppercase tracking-widest">Último ano</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
        <KPICard title="Acervo Total" value={stats?.total || 0} label="Processos cadastrados" icon={Archive} colorClass="bg-success" glowColor="oklch(0.62 0.16 158)" isLoading={isLoading} />
        <KPICard title="Disponíveis" value={stats?.inArquivo || 0} label="No arquivo físico" icon={CheckCircle2} colorClass="bg-warning" glowColor="oklch(0.78 0.15 80)" isLoading={isLoading} />
        <KPICard title="Em Análise" value={stats?.emAnalise || 0} label="Em tramitação" icon={RotateCw} colorClass="bg-info" glowColor="oklch(0.55 0.20 295)" isLoading={isLoading} />
        <KPICard title="Em Atraso" value={stats?.emAtraso || 0} label="Devoluções pendentes" icon={AlertCircle} colorClass="bg-destructive" glowColor="oklch(0.58 0.21 25)" isLoading={isLoading} />
        <KPICard title="Digitalizados" value={stats?.comAnexo || 0} label="Com anexos digitais" icon={FileVideo} colorClass="bg-gold" glowColor="oklch(0.72 0.13 84)" isLoading={isLoading} />
      </div>


      {/* Linha de Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Barras: Acervo por Secretaria */}
        <ChartCard title="Processos por Secretaria" subtitle="Quantidade de processos">
          <div className="h-[240px] w-full">
            {isLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : stats?.porSecretaria?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.porSecretaria} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={9} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontWeight: 700 }} interval={0} angle={-15} textAnchor="end" height={48} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontWeight: 700 }} />
                  <Tooltip cursor={{ fill: "#f8fafc" }} contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontWeight: 700, fontSize: "10px" }} />
                  <Bar dataKey="value" fill="#3F7D4E" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground font-medium italic">Sem dados para exibir</div>
            )}
          </div>
          {!isLoading && <p className="text-[11px] font-bold text-muted-foreground mt-3">Total: {stats?.total || 0}</p>}
        </ChartCard>

        {/* Linha: Fluxo de Movimentações */}
        <ChartCard title="Fluxo de Movimentações" subtitle="Evolução no período">
          <div className="h-[240px] w-full">
            {isLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : stats?.movPorMes?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.movPorMes} margin={{ top: 16, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontWeight: 700 }} />
                  <YAxis fontSize={10} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontWeight: 700 }} />
                  <Tooltip cursor={{ stroke: "#e2e8f0" }} contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontWeight: 700, fontSize: "10px" }} />
                  <Line type="monotone" dataKey="value" stroke="#3F7D4E" strokeWidth={3} dot={{ r: 4, fill: "#C9A227", strokeWidth: 0 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground font-medium italic">Sem dados históricos</div>
            )}
          </div>
        </ChartCard>

        {/* Rosca: Processos por Status */}
        <ChartCard title="Processos por Status" subtitle="Distribuição atual">
          <div className="flex items-center gap-4">
            <div className="h-[200px] w-[150px] shrink-0">
              {isLoading ? (
                <div className="h-full w-full flex items-center justify-center"><Skeleton className="h-32 w-32 rounded-full" /></div>
              ) : statusData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value">
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontWeight: 700, fontSize: "10px" }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground font-medium italic">Sem dados</div>
              )}
            </div>
            <div className="flex-1 space-y-2.5">
              {!isLoading && statusData.map((d) => (
                <div key={d.name} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-foreground">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    {d.name}
                  </span>
                  <span className="font-bold text-muted-foreground whitespace-nowrap">
                    {d.value} ({statusTotal ? Math.round((d.value / statusTotal) * 100) : 0}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
          {!isLoading && <p className="text-[11px] font-bold text-muted-foreground mt-3">Total: {statusTotal}</p>}
        </ChartCard>
      </div>

      {/* Linha de Tabelas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Últimas Movimentações */}
        <div className="bg-white rounded-[24px] shadow-soft border border-border overflow-hidden">
          <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-slate-50/50">
            <h3 className="font-black uppercase tracking-wider text-foreground text-sm flex items-center gap-2">
              <RotateCw className="h-4 w-4 text-primary" />
              Últimas Movimentações
            </h3>
            <Button variant="ghost" size="sm" asChild className="text-[10px] font-bold uppercase tracking-widest h-8 rounded-lg">
              <Link to="/movimentacoes">Ver todas <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-border">
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Data/Hora</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Processo</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Ação</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => (
                    <tr key={i}><td colSpan={4} className="px-6 py-4"><Skeleton className="h-4 w-full" /></td></tr>
                  ))
                ) : movFiltradas.length ? (
                  movFiltradas.slice(0, 5).map((mov: any) => (
                    <tr key={mov.id} className="hover:bg-muted/30 transition-colors group">
                      <td className="px-6 py-4 text-xs font-medium text-foreground whitespace-nowrap">
                        {format(new Date(mov.created_at), "dd/MM/yy 'às' HH:mm")}
                      </td>
                      <td className="px-6 py-4">
                        <Link to={`/processos/${mov.processo_id}` as any} className="text-xs font-bold text-primary hover:underline">
                          {mov.numero_processo}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <span className={formatBadge(mov.tipo_movimentacao)}>{mov.tipo_movimentacao}</span>
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-muted-foreground">
                        {mov.registrado_por_nome?.split(" ")[0] || "Sistema"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="px-6 py-8 text-center text-xs text-muted-foreground font-medium italic">Nenhuma movimentação registrada</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Alertas – Devoluções em Atraso */}
        <div className="bg-white rounded-[24px] shadow-soft border border-destructive/30 overflow-hidden">
          <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-red-50/40">
            <h3 className="font-black uppercase tracking-wider text-destructive text-sm flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              Alertas – Devoluções em Atraso
            </h3>
            <Button variant="ghost" size="sm" asChild className="text-[10px] font-bold uppercase tracking-widest h-8 rounded-lg">
              <Link to="/movimentacoes">Ver pendências <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 border-b border-border">
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Processo</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Retirado por</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Data Retirada</th>
                  <th className="px-6 py-3 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Atraso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => (
                    <tr key={i}><td colSpan={4} className="px-6 py-4"><Skeleton className="h-4 w-full" /></td></tr>
                  ))
                ) : atrasos.length ? (
                  atrasos.map((mov: any) => (
                    <tr key={mov.id} className="hover:bg-red-50/40 transition-colors">
                      <td className="px-6 py-4">
                        <Link to={`/processos/${mov.processo_id}` as any} className="text-xs font-bold text-primary hover:underline flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-destructive" />
                          {mov.numero_processo}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-xs font-semibold text-muted-foreground">
                        {mov.secretaria_solicitante || "—"}
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-foreground whitespace-nowrap">
                        {mov.data_retirada ? format(new Date(mov.data_retirada), "dd/MM/yyyy") : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-bold text-destructive whitespace-nowrap">
                          {diasAtraso(mov.data_prevista_devolucao)} dias
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="px-6 py-10 text-center text-xs text-muted-foreground font-medium italic">Nenhuma devolução em atraso. Tudo em ordem!</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ações Rápidas */}
      {permissions?.canUseQuickActions && (
        <div className="bg-white rounded-[24px] p-6 shadow-soft border border-border">
          <h3 className="font-black uppercase tracking-wider text-foreground text-sm mb-6">Ações Rápidas</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button asChild variant="outline" className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 border-slate-100 hover:border-primary hover:bg-primary-soft hover:text-primary transition-all group">
              <Link to="/processos/novo" className="flex flex-col items-center gap-1">
                <Plus className="h-5 w-5" />
                <span className="text-[10px] font-black uppercase tracking-widest">Novo</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 border-slate-100 hover:border-primary hover:bg-primary-soft hover:text-primary transition-all group">
              <Link to="/processos" className="flex flex-col items-center gap-1">
                <Search className="h-5 w-5" />
                <span className="text-[10px] font-black uppercase tracking-widest">Buscar</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 border-slate-100 hover:border-primary hover:bg-primary-soft hover:text-primary transition-all group">
              <Link to="/relatorios" className="flex flex-col items-center gap-1">
                <BarChart3 className="h-5 w-5" />
                <span className="text-[10px] font-black uppercase tracking-widest">Relatórios</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 border-slate-100 hover:border-primary hover:bg-primary-soft hover:text-primary transition-all group">
              <Link to="/digitalizacao" className="flex flex-col items-center gap-1">
                <ScanLine className="h-5 w-5" />
                <span className="text-[10px] font-black uppercase tracking-widest">Digitalizar</span>
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
