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
  RotateCcw, 
  Search, 
  Loader2, 
  CheckCircle2,
  Calendar,
  User,
  ArrowDownLeft,
  X
} from "lucide-react";
import { generateReturnTerm } from "@/lib/pdf-utils";
import { logAction } from "@/lib/auth-utils";
import { Autocomplete } from "@/components/Autocomplete";
import { useDynamicSearch } from "@/hooks/use-dynamic-search";

interface ReturnModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ReturnModal({ open, onOpenChange, onSuccess }: ReturnModalProps) {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [movimentacoes, setMovimentacoes] = useState<any[]>([]);
  const [selectedMov, setSelectedMov] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { searchUniqueValues } = useDynamicSearch();
  
  const [formData, setFormData] = useState({
    servidor_devolveu: "",
    data_devolucao: new Date().toISOString().split("T")[0],
    observacao_devolucao: ""
  });

  useEffect(() => {
    if (searchTerm.length > 2) {
      const search = async () => {
        setIsSearching(true);
        const { data } = await supabase
          .from("movimentacoes")
          .select(`*, processos (id, numero_processo, ano, assunto)`)
          .eq("tipo_movimentacao", "Retirada")
          .is("data_devolucao", null)
          .ilike("processos.numero_processo", `%${searchTerm}%`)
          .limit(5);
        
        // Manual filter because of join ilike limitation
        const filtered = (data || []).filter((m: any) => 
          m.processos?.numero_processo?.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        setMovimentacoes(filtered);
        setIsSearching(false);
      };
      search();
    } else {
      setMovimentacoes([]);
    }
  }, [searchTerm]);

  const handleSave = async (e: any) => {
    e.preventDefault();
    if (!selectedMov) {
      toast.error("Selecione um processo retirado");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      
      const { data: mov, error: movError } = await supabase
        .from("movimentacoes")
        .update({
          data_devolucao: (() => {
            const [y, m, d] = formData.data_devolucao.split("-").map(Number);
            const now = new Date();
            return new Date(y, (m || 1) - 1, d || 1, now.getHours(), now.getMinutes(), now.getSeconds()).toISOString();
          })(),
          status: "concluido",
          servidor_devolveu: formData.servidor_devolveu,
          observacao_devolucao: formData.observacao_devolucao,
          registrado_por_devolucao: user?.id
        })
        .eq("id", selectedMov.id)
        .select(`*, processos (numero_processo, ano, assunto)`)
        .single();

      if (movError) throw movError;

      const { error: procError } = await supabase
        .from("processos")
        .update({
          status: "arquivado",
          status_arquivo_fisico: "no_arquivo"
        })
        .eq("id", selectedMov.processo_id);

      if (procError) throw procError;

      // Audit Log
      await logAction({
        action: "RETURN",
        tabela: "movimentacoes",
        registro_id: mov.id,
        metadata: { process_id: selectedMov.processo_id, data: formData }
      });

      toast.success("Devolução registrada com sucesso!", {
        action: {
          label: "Gerar PDF",
          onClick: () => generateReturnTerm(mov)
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
    setSelectedMov(null);
    setSearchTerm("");
    setFormData({
      servidor_devolveu: "",
      data_devolucao: new Date().toISOString().split("T")[0],
      observacao_devolucao: ""
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[32px] max-w-2xl p-0 overflow-hidden border-none shadow-2xl">
        <div className="bg-emerald-900 px-8 py-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-600 flex items-center justify-center">
              <RotateCcw className="h-6 w-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-black uppercase tracking-tight">Registrar Devolução</DialogTitle>
              <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest">Entrada de arquivo físico</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="p-8 space-y-6">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Buscar Processo Retirado*</Label>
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
            
            {movimentacoes.length > 0 && !selectedMov && (
              <div className="bg-white border border-slate-100 rounded-xl shadow-premium overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                {movimentacoes.map(m => (
                  <button 
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMov(m)}
                    className="w-full px-4 py-3 text-left hover:bg-emerald-50 transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-700">{m.processos?.numero_processo}/{m.processos?.ano}</p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase truncate max-w-[300px]">Retirado por: {m.servidor_retirou}</p>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-slate-300 group-hover:text-emerald-600" />
                  </button>
                ))}
              </div>
            )}

            {selectedMov && (
              <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ArrowDownLeft className="h-5 w-5 text-emerald-600" />
                  <div>
                    <p className="text-xs font-black text-emerald-900">{selectedMov.processos?.numero_processo}/{selectedMov.processos?.ano}</p>
                    <p className="text-[10px] font-bold text-emerald-600 uppercase">Retirado em {new Date(selectedMov.data_retirada).toLocaleDateString()}</p>
                  </div>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => setSelectedMov(null)} className="h-8 w-8 text-emerald-400 hover:text-emerald-700 hover:bg-emerald-100">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Servidor que Devolveu*</Label>
              <Autocomplete
                fetchOptions={(q) => searchUniqueValues("movimentacoes", "servidor_devolveu", q)}
                value={formData.servidor_devolveu}
                onChange={(v) => setFormData({ ...formData, servidor_devolveu: v })}
                placeholder="Busque ou digite o servidor..."
                allowCustom={true}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Data da Devolução*</Label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input type="date" required value={formData.data_devolucao} onChange={e => setFormData({...formData, data_devolucao: e.target.value})} className="h-12 pl-11 rounded-xl" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Observações da Devolução</Label>
            <Textarea value={formData.observacao_devolucao} onChange={e => setFormData({...formData, observacao_devolucao: e.target.value})} className="min-h-[80px] rounded-xl" placeholder="Relate o estado do documento na entrega..." />
          </div>

          <DialogFooter className="mt-8 border-t border-slate-50 pt-6">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-bold uppercase tracking-widest text-[10px]">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-xl font-black uppercase tracking-widest text-xs h-12 px-8 bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RotateCcw className="h-4 w-4 mr-2" />}
              Confirmar Devolução
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
