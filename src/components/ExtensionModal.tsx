import { useState } from "react";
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
import { Clock, Loader2 } from "lucide-react";

export function ExtensionModal({ open, onOpenChange, movimentacao, onSuccess }: any) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    data_prevista_devolucao: movimentacao?.data_prevista_devolucao?.split("T")[0] || "",
    justificativa: ""
  });

  const handleSave = async (e: any) => {
    e.preventDefault();
    if (!formData.justificativa) {
      toast.error("Justificativa obrigatória");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      
      const { error } = await supabase
        .from("movimentacoes")
        .update({
          data_prevista_devolucao: formData.data_prevista_devolucao,
        })
        .eq("id", movimentacao.id);

      if (error) throw error;

      // Audit Log
      await supabase.from("audit_logs").insert({
        action: "EXTENSION",
        tabela: "movimentacoes",
        registro_id: movimentacao.id,
        user_name: user?.email,
        justificativa: formData.justificativa,
        metadata: { from: movimentacao.data_prevista_devolucao, to: formData.data_prevista_devolucao }
      });

      toast.success("Prazo estendido com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["processos"] });
      queryClient.invalidateQueries({ queryKey: ["movimentacoes"] });
      queryClient.invalidateQueries({ queryKey: ["relatorios"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      const msg = err?.message || err?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-primary" />
            <DialogTitle className="text-lg font-black uppercase tracking-tight">Estender Prazo</DialogTitle>
          </div>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Nova Data de Devolução*</Label>
            <Input 
              type="date" 
              required 
              value={formData.data_prevista_devolucao} 
              onChange={e => setFormData({...formData, data_prevista_devolucao: e.target.value})} 
              className="h-12 rounded-xl" 
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Justificativa*</Label>
            <Textarea 
              required 
              value={formData.justificativa} 
              onChange={e => setFormData({...formData, justificativa: e.target.value})} 
              className="min-h-[100px] rounded-xl" 
              placeholder="Descreva o motivo da extensão..." 
            />
          </div>
          <DialogFooter className="pt-4">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="rounded-xl font-bold uppercase tracking-widest text-[10px]">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-xl font-black uppercase tracking-widest text-[10px]">
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirmar Extensão
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
