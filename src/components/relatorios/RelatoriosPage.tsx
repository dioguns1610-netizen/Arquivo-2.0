import { useState } from "react";
import { useRelatorios } from "@/hooks/use-relatorios";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, FileDown, TrendingUp, PieChart as PieIcon, LineChart as LineIcon } from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

const COLORS = ["#2563EB", "#10B981", "#F59E0B", "#EF4444", "#6366F1", "#8B5CF6", "#EC4899"];

export default function RelatoriosPage() {
  const [filters, setFilters] = useState({});
  const { data, isLoading } = useRelatorios(filters);
  const { permissions } = useAuth();

  if (permissions && !permissions.canViewReports) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Você não tem permissão para acessar os relatórios.</p>
      </div>
    );
  }

  const exportToExcel = () => {
    if (!data?.processos) return;
    const ws = XLSX.utils.json_to_sheet(data.processos);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Relatório");
    XLSX.writeFile(wb, "relatorio_sgam.xlsx");
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-foreground uppercase flex items-center gap-2">
            <BarChart3 className="w-8 h-8 text-primary" /> Relatórios Estratégicos
          </h2>
          <p className="text-sm text-muted-foreground">Análise de dados, acervo e produtividade.</p>
        </div>
        {permissions?.canExportData && (
          <Button onClick={exportToExcel} disabled={isLoading} className="rounded-xl shadow-soft font-black uppercase tracking-widest gap-2">
            <FileDown className="w-4 h-4" /> Exportar Dados
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className="border-none shadow-soft">
            <CardHeader>
              <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-primary" /> Por Status
              </CardTitle>
            </CardHeader>
            <CardContent className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.porStatus}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {data?.porStatus.map((_entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-none shadow-soft">
            <CardHeader>
              <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Acervo por Secretaria
              </CardTitle>
            </CardHeader>
            <CardContent className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.porSecretaria}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={10} hide />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-none shadow-soft">
            <CardHeader>
              <CardTitle className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                <LineIcon className="w-4 h-4 text-primary" /> Histórico Mensal
              </CardTitle>
            </CardHeader>
            <CardContent className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.porMes}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="bg-white rounded-[32px] p-8 shadow-soft border border-border">
        <h3 className="text-sm font-black uppercase tracking-widest mb-6">Métricas Gerais</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { label: "Total Geral", val: data?.totais.total },
            { label: "Arquivados", val: data?.totais.arquivados },
            { label: "Em Tramitação", val: data?.totais.emTramitacao },
            { label: "% Digitalizados", val: `${data?.totais.digitalizados.toFixed(1)}%` },
          ].map((m, i) => (
            <div key={i} className="space-y-1">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{m.label}</p>
              <p className="text-3xl font-black text-foreground">{m.val}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}