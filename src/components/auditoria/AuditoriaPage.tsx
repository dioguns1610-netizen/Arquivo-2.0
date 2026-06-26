import { useState } from "react";
import { useAuditoria, getSeverity } from "@/hooks/use-auditoria";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter, History } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function AuditoriaPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [severity, setSeverity] = useState<string>("all");
  const { data, isLoading } = useAuditoria({ searchTerm, severity: severity === 'all' ? undefined : severity as any });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-foreground uppercase flex items-center gap-2">
            <History className="w-8 h-8 text-primary" /> Auditoria
          </h2>
          <p className="text-sm text-muted-foreground">Monitoramento completo de alterações e acessos.</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-soft border border-border space-y-6">
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por usuário ou e-mail..." 
              className="pl-11 h-12 rounded-xl"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="w-48 h-12 rounded-xl">
              <SelectValue placeholder="Severidade" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="SUCESSO">Sucesso</SelectItem>
              <SelectItem value="AVISO">Aviso</SelectItem>
              <SelectItem value="FALHA">Falha</SelectItem>
              <SelectItem value="CRÍTICO">Crítico</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-100">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Data/Hora</TableHead>
                <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Usuário</TableHead>
                <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Ação</TableHead>
                <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500">Tabela</TableHead>
                <TableHead className="font-black text-[10px] uppercase tracking-widest text-slate-500 text-center">Severidade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={5}><Skeleton className="h-12 w-full" /></TableCell></TableRow>
                ))
              ) : data?.data.length ? (
                data.data.map((log: any) => {
                  const sev = getSeverity(log.action);
                  return (
                    <TableRow key={log.id} className="hover:bg-slate-50/50">
                      <TableCell className="text-[11px] font-bold text-slate-600">
                        {format(new Date(log.created_at), "dd/MM/yyyy HH:mm:ss")}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-black text-foreground">{log.user_name}</p>
                        <p className="text-[10px] text-muted-foreground">{log.email}</p>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-slate-700">{log.action}</TableCell>
                      <TableCell className="text-[10px] font-bold text-slate-400 uppercase">{log.tabela || '---'}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={cn("text-[9px] font-black uppercase tracking-widest border-none", 
                          sev === 'CRÍTICO' ? 'bg-red-50 text-red-600' :
                          sev === 'FALHA' ? 'bg-orange-50 text-orange-600' :
                          sev === 'AVISO' ? 'bg-blue-50 text-blue-600' :
                          'bg-emerald-50 text-emerald-600'
                        )}>
                          {sev}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow><TableCell colSpan={5} className="py-20 text-center text-slate-400">Nenhum log encontrado.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}