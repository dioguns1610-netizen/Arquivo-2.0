import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { 
  Plus, 
  Search, 
  Loader2, 
  ArrowRightLeft,
  Calendar,
  Building2,
  User,
  FileText,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { generateWithdrawalTerm } from "@/lib/pdf-utils";
import { logAction } from "@/lib/auth-utils";
import { Autocomplete } from "@/components/Autocomplete";
import { useDynamicSearch } from "@/hooks/use-dynamic-search";

interface WithdrawalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function WithdrawalModal({ open, onOpenChange, onSuccess }: WithdrawalModalProps) {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [processes, setProcesses] = useState<any[]>([]);
  const [selectedProcess, setSelectedProcess] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { searchUniqueValues } = useDynamicSearch();
  
  const [formData, setFormData] = useState({
    secretaria_solicitante: "",
    servidor_retirou: "",
    data_retirada: new Date().toISOString().split("T")[0],
    data_prevista_devolucao: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    observacao: ""
  });

  useEffect(() => {
    if (searchTerm.length > 2) {
      const search = async () => {
        setIsSearching(true);
        const { data } = await supabase
          .from("processos")
          .select("*")
          .ilike("numero_processo", `%${searchTerm}%`)
          .eq("status_arquivo_fisico", "no_arquivo")
          .is("deleted_at", null)
          .limit(5);
        setProcesses(data || []);
        setIsSearching(false);
      };
      search();
    } else {
      setProcesses([]);
    }
  }, [searchTerm]);

  const handleSave = async (e: any) => {
    e.preventDefault();
    if (!selectedProcess) {
      toast.error("Selecione um processo");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      
      const { data: mov, error: movError } = await supabase
        .from("movimentacoes")
        .insert({
          processo_id: selectedProcess.id,
          tipo_movimentacao: "Retirada",
          status: "ativo",
          secretaria_solicitante: formData.secretaria_solicitante,
          servidor_retirou: formData.servidor_retirou,
          data_retirada: formData.data_retirada + "T12:00:00.000Z",
          data_prevista_devolucao: formData.data_prevista_devolucao + "T12:00:00.000Z",
          registrado_por_retirada: user?.id,
          observacao: formData.observacao
        })
        .select(`*, processos (numero_processo, ano, assunto)`)
        .single();

      if (movError) throw movError;

      const { error: procError } = await supabase
        .from("processos")
        .update({
          status: "retirado",
          status_arquivo_fisico: "retirado"
        })
        .eq("id", selectedProcess.id);

      if (procError) throw procError;

      // Audit Log
      await logAction({
        action: "WITHDRAWAL",
        tabela: "movimentacoes",
        registro_id: mov.id,
        metadata: { process_id: selectedProcess.id, data: formData }
      });

      toast.success("Retirada registrada com sucesso!", {
        action: {
          label: "Gerar PDF",
          onClick: () => generateWithdrawalTerm(mov)
        }
      });

      queryClient.invalidateQueries({ queryKey: ["processos"] });
      queryClient.invalidateQueries({ queryKey: ["processo"] });
      queryClient.invalidateQueries({ queryKey: ["movimentacoes"] });
      queryClient.invalidateQueries({ queryKey: ["relatorios"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });

      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (err: any) {
      const msg = err?.message || err?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedProcess(null);
    setSearchTerm("");
    setFormData({
      secretaria_solicitante: "",
      servidor_retirou: "",
      data_retirada: new Date().toISOString().split("T")[0],
      data_prevista_devolucao: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
      observacao: ""
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[32px] max-w-2xl p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-slate-900 px-8 py-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center">
              <Plus className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-black uppercase tracking-tight">Registrar Retirada</DialogTitle>
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Saída de arquivo físico</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="p-8 space-y-6">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Buscar Processo*</Label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                placeholder="Digite o número do processo..." 
                className="h-12 pl-12 rounded-xl bg-slate-50 border-slate-100 focus:bg-white"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoComplete="off"
              />
              {isSearching && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-primary" />}
            </div>
            
            {processes.length > 0 && !selectedProcess && (
              <div className="bg-white border border-slate-100 rounded-xl shadow-premium overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                {processes.map(p => (
                  <button 
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProcess(p)}
                    className="w-full px-4 py-3 text-left hover:bg-primary-soft transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-700">{p.numero_processo}/{p.ano}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate max-w-[300px]">{p.assunto}</p>
                    </div>
                    <Plus className="h-4 w-4 text-slate-300 group-hover:text-primary" />
                  </button>
                ))}
              </div>
            )}

            {selectedProcess && (
              <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="text-xs font-black text-blue-900">{selectedProcess.numero_processo}/{selectedProcess.ano}</p>
                    <p className="text-[10px] font-bold text-blue-600 uppercase">Selecionado</p>
                  </div>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => setSelectedProcess(null)} className="h-8 w-8 text-blue-400 hover:text-blue-700 hover:bg-blue-100">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Secretaria Solicitante*</Label>
              <Autocomplete
                fetchOptions={(q) => searchUniqueValues("movimentacoes", "secretaria_solicitante", q)}
                value={formData.secretaria_solicitante}
                onChange={(v) => setFormData({ ...formData, secretaria_solicitante: v })}
                placeholder="Busque ou digite a secretaria..."
                allowCustom={true}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Servidor que Retirou*</Label>
              <Autocomplete
                fetchOptions={(q) => searchUniqueValues("movimentacoes", "servidor_retirou", q)}
                value={formData.servidor_retirou}
                onChange={(v) => setFormData({ ...formData, servidor_retirou: v })}
                placeholder="Busque ou digite o servidor..."
                allowCustom={true}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Data de Retirada*</Label>
              <Input 
                type="date" 
                required 
                value={formData.data_retirada} 
                min={new Date().toISOString().split("T")[0]}
                max={new Date().toISOString().split("T")[0]}
                onChange={e => setFormData({...formData, data_retirada: e.target.value})} 
                className="h-12 rounded-xl" 
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Prazo de Devolução*</Label>
              <Input 
                type="date" 
                required 
                value={formData.data_prevista_devolucao} 
                min={formData.data_retirada}
                onChange={e => setFormData({...formData, data_prevista_devolucao: e.target.value})} 
                className="h-12 rounded-xl" 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Observações</Label>
            <Textarea value={formData.observacao} onChange={e => setFormData({...formData, observacao: e.target.value})} className="min-h-[80px] rounded-xl" placeholder="Algum detalhe adicional sobre o estado do documento..." />
          </div>

          <DialogFooter className="mt-8 border-t border-slate-50 pt-6">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-bold uppercase tracking-widest text-[10px]">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-xl font-black uppercase tracking-widest text-xs h-12 px-8 bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ArrowRightLeft className="h-4 w-4 mr-2" />}
              Confirmar Retirada
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
