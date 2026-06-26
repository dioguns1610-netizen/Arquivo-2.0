import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAction } from "@/lib/auth-utils";
import { useConfiguracoesDinamicas } from "@/hooks/use-configuracoes-dinamicas";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogTrigger
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ArrowRightLeft } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function MoveProcessoModal({ processo, onSuccess }: any) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: configs } = useConfiguracoesDinamicas();
  const [formData, setFormData] = useState({
    setor_arquivo: processo.setor_arquivo || "",
    responsavel: processo.responsavel || "",
    sala_galpao: processo.sala_galpao || "",
    fileira: processo.fileira || "",
    estante: processo.estante || "",
    prateleira: processo.prateleira || "",
    caixa: processo.caixa || "",
    pasta: processo.pasta || "",
    volume: processo.volume || "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // Normaliza campos vazios: colunas UUID/opcionais não aceitam "" (string vazia)
      const n = (v: string) => (v.trim() === "" ? null : v);
      const updateData = {
        setor_arquivo: n(formData.setor_arquivo),
        responsavel: n(formData.responsavel),
        sala_galpao: n(formData.sala_galpao),
        fileira: n(formData.fileira),
        estante: n(formData.estante),
        prateleira: n(formData.prateleira),
        caixa: n(formData.caixa),
        pasta: n(formData.pasta),
        volume: n(formData.volume),
      };

      const { error } = await supabase.from("processos").update(updateData).eq("id", processo.id);

      if (error) throw error;

      // Audit Log
      await logAction({
        action: "MOVE",
        tabela: "processos",
        registro_id: processo.id,
        metadata: { from: processo.codigo_localizacao_auto, to: formData }
      });

      toast.success("Processo movido com sucesso!");
      // Invalida todas as queries que dependem da localização do processo
      // para refletir o novo endereço em todo o sistema (lista, hierarquia de
      // arquivos, processos por localização, detalhe e dashboard).
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["processos"] }),
        queryClient.invalidateQueries({ queryKey: ["arquivo-hierarquia"] }),
        queryClient.invalidateQueries({ queryKey: ["processes-location"] }),
        queryClient.invalidateQueries({ queryKey: ["processo"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["relatorios"] }),
      ]);
      onSuccess();
      setOpen(false);
    } catch (err: any) {
      const msg = err?.message || err?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="text-[10px] font-bold uppercase tracking-widest gap-2 cursor-pointer flex items-center p-2 hover:bg-slate-50 w-full rounded-lg">
          <ArrowRightLeft className="h-3.5 w-3.5" /> Mover Processo
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight">Mover Processo</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1">
            <Label className="text-[10px] font-bold uppercase tracking-widest">Estrutura Física</Label>
            <Select
              onValueChange={(v) => {
                // Puxa automaticamente o responsável vinculado à estrutura física
                const resp = configs?.setores_responsaveis?.[v];
                setFormData((prev) => ({
                  ...prev,
                  setor_arquivo: v,
                  responsavel: resp !== undefined ? resp : prev.responsavel,
                }));
              }}
              value={formData.setor_arquivo}
            >
              <SelectTrigger className="rounded-xl h-10">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {(configs?.setores_arquivo || []).map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1">
            <Label className="text-[10px] font-bold uppercase tracking-widest">Responsável</Label>
            <Input
              value={formData.responsavel}
              onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })}
              className="rounded-xl"
              maxLength={200}
            />
          </div>
          {["sala_galpao", "fileira", "estante", "prateleira", "caixa", "pasta", "volume"].map(field => (
            <div key={field} className="space-y-1">
              <Label className="text-[10px] font-bold uppercase tracking-widest capitalize">{field.replace('_', ' ')}</Label>
              <Input
                value={formData[field as keyof typeof formData]}
                onChange={(e) => setFormData({...formData, [field]: e.target.value})}
                className="rounded-xl"
                maxLength={field === 'caixa' ? 20 : 400}
              />
            </div>
          ))}
          <DialogFooter className="col-span-2 mt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-xl font-bold uppercase tracking-widest">
              Confirmar Movimentação
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
