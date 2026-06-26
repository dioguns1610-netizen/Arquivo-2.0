import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { 
  Archive, 
  Plus, 
  ChevronRight, 
  ChevronDown, 
  Box, 
  MapPin, 
  FileText,
  ScanLine,
  MoreHorizontal,
  Eye,
  ArrowRightLeft,
  QrCode,
  Printer,
  ChevronLeft,
  Home
} from "lucide-react";
import { useArquivos, ArchiveNode } from "@/hooks/use-arquivos";
import { useProcessesInLocation } from "@/hooks/use-processes-location";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QRCodeSVG } from "qrcode.react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAction } from "@/lib/auth-utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoveProcessoModal } from "@/components/MoveProcessoModal";

export const Route = createFileRoute("/_authenticated/arquivos")({
  component: ArquivosPage,
});

function TreeNode({ node, onSelect, activeId }: { node: ArchiveNode; onSelect: (node: ArchiveNode) => void; activeId?: string }) {
  const [isOpen, setIsOpen] = useState(node.type === 'root');
  const isSelected = activeId === node.id;
  const hasChildren = node.children.length > 0;

  return (
    <div>
      <div 
        className={cn(
          "flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg text-[11px] font-bold uppercase tracking-widest transition-all",
          isSelected ? "bg-primary text-white shadow-soft" : "text-muted-foreground hover:bg-slate-50 hover:text-foreground"
        )}
        onClick={() => {
          if (hasChildren) setIsOpen(!isOpen);
          onSelect(node);
        }}
      >
        <div className="w-4 flex items-center justify-center">
          {hasChildren && (isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />)}
        </div>
        {node.type === 'root' ? <Archive className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
        <span className="flex-1 truncate">{node.name}</span>
        <Badge variant="secondary" className={cn("text-[9px] h-5 px-1.5", isSelected ? "bg-white/20 text-white border-none" : "bg-slate-100")}>
          {node.count}
        </Badge>
      </div>
      
      {isOpen && hasChildren && (
        <div className="ml-4 border-l border-slate-100 pl-1 mt-1 space-y-1">
          {node.children.map(child => (
            <TreeNode key={child.id} node={child} onSelect={onSelect} activeId={activeId} />
          ))}
        </div>
      )}
    </div>
  );
}

function CreateUnidadeModal({ open, onOpenChange, onSuccess }: any) {
  const [nome, setNome] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [descricao, setDescricao] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const novoSetor = nome.trim();
      if (!novoSetor) throw new Error("Informe o nome da estrutura.");

      // Lê a lista atual de setores (Estrutura Física) das configurações
      const { data: settingRow } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "setores_arquivo")
        .maybeSingle();

      const atual: string[] = Array.isArray(settingRow?.value)
        ? (settingRow!.value as string[])
        : [];

      if (atual.some(s => s.toLowerCase() === novoSetor.toLowerCase())) {
        throw new Error("Esta estrutura física já existe.");
      }

      const atualizado = [...atual, novoSetor];

      const { error } = await supabase
        .from("app_settings")
        .upsert({ key: "setores_arquivo", value: atualizado }, { onConflict: "key" });

      if (error) throw error;

      // Vincula o responsável pela estrutura física (puxado automaticamente no cadastro/edição de processos)
      const { data: respRow } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "setores_responsaveis")
        .maybeSingle();

      const mapaResp: Record<string, string> =
        respRow?.value && typeof respRow.value === "object" && !Array.isArray(respRow.value)
          ? (respRow.value as Record<string, string>)
          : {};

      mapaResp[novoSetor] = responsavel.trim();

      const { error: respError } = await supabase
        .from("app_settings")
        .upsert({ key: "setores_responsaveis", value: mapaResp }, { onConflict: "key" });

      if (respError) throw respError;

      await logAction({
        action: "UPDATE",
        tabela: "app_settings",
        registro_id: "setores_arquivo",
        metadata: { novo_setor: novoSetor, responsavel, descricao }
      });

      toast.success("Estrutura física criada com sucesso!");
      onSuccess();
      onOpenChange(false);
      setNome("");
      setResponsavel("");
      setDescricao("");
    } catch (err: any) {
      toast.error("Erro ao criar estrutura", { description: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight">Nova Estrutura Física</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest">Nome da Estrutura*</Label>
            <Input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="EX: Extensão Prefeitura" className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest">Responsável pela Estrutura</Label>
            <Input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="EX: Wellington" className="rounded-xl" />
            <p className="text-[10px] text-muted-foreground italic">Será vinculado automaticamente ao selecionar esta estrutura em processos.</p>
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest">Descrição</Label>
            <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Breve descrição da localidade..." className="rounded-xl min-h-[80px]" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="rounded-xl font-bold uppercase tracking-widest">
              {isSubmitting ? "Salvando..." : "Criar Estrutura"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateCaixaModal({ open, onOpenChange, initialPath, onSuccess }: any) {
  const [codigo, setCodigo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from("caixas").insert({
        codigo,
        descricao,
        setor_arquivo: initialPath?.setor_arquivo,
        sala_galpao: initialPath?.sala,
        fileira: initialPath?.fileira,
        estante: initialPath?.estante,
        prateleira: initialPath?.prateleira
      });

      if (error) throw error;

      // Audit Log
      await logAction({
        action: "INSERT",
        tabela: "caixas",
        registro_id: codigo,
        metadata: { codigo, initialPath }
      });

      toast.success("Caixa cadastrada com sucesso!");
      onSuccess();
      onOpenChange(false);
      setCodigo("");
      setDescricao("");
    } catch (err: any) {
      toast.error("Erro ao criar caixa", { description: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight">Nova Caixa</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest">Código da Caixa*</Label>
            <Input required value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="EX: CX-001" className="rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest">Descrição</Label>
            <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Conteúdo da caixa..." className="rounded-xl min-h-[80px]" />
          </div>
          <div className="p-4 bg-slate-50 rounded-2xl space-y-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Localização Destino:</p>
            <p className="text-xs font-bold text-primary">
              {Object.values(initialPath || {}).filter(Boolean).join(" / ") || "Selecione uma estrutura"}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isSubmitting || !initialPath?.setor_arquivo} className="rounded-xl font-bold uppercase tracking-widest">
              {isSubmitting ? "Salvando..." : "Criar Caixa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LabelModal({ open, onOpenChange, processo }: any) {
  const printLabel = () => {
    const printContent = document.getElementById("printable-label-content");
    if (!printContent) return;
    const win = window.open('', '', 'height=500,width=500');
    win?.document.write('<html><head><title>Etiqueta</title>');
    win?.document.write('<style>body{font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;padding:20px;text-align:center;} .label{border:2px solid #000;padding:20px;border-radius:10px;width:300px;} svg{margin-bottom:10px;}</style>');
    win?.document.write('</head><body><div class="label">');
    win?.document.write(printContent.innerHTML);
    win?.document.write('</div></body></html>');
    win?.document.close();
    win?.focus();
    setTimeout(() => {
      win?.print();
      win?.close();
    }, 250);
  };

  if (!processo) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-sm">
        <div id="printable-label-content" className="p-8 flex flex-col items-center text-center space-y-6">
          <div className="bg-card p-4 rounded-3xl shadow-gold border-2 border-gold/60">
            <QRCodeSVG value={JSON.stringify({ id: processo.id, loc: processo.codigo_localizacao_auto })} size={160} />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black tracking-tight">{processo.numero_processo}/{processo.ano}</h2>
            <div className="px-3 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-widest">
              {processo.codigo_localizacao_auto || "SEM LOCALIZAÇÃO"}
            </div>
          </div>
          <div className="w-full pt-6 border-t border-slate-100 grid grid-cols-2 gap-4">
            <div className="text-left">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Sala</p>
              <p className="text-xs font-black">{processo.sala_galpao || "---"}</p>
            </div>
            <div className="text-left">
              <p className="text-[9px] font-bold uppercase text-muted-foreground">Caixa</p>
              <p className="text-xs font-black">{processo.caixa || "---"}</p>
            </div>
          </div>
        </div>
        <DialogFooter className="sm:justify-center px-6 pb-6">
          <Button onClick={printLabel} className="w-full rounded-xl font-bold uppercase tracking-widest gap-2">
            <Printer className="h-4 w-4" /> Imprimir Etiqueta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ArquivosPage() {
  const { data: treeData, isLoading: isTreeLoading, refetch: refetchTree } = useArquivos();
  const { permissions } = useAuth();
  const canCreateFileLocation = permissions?.canCreateFileLocation;
  const [selectedUnidadeId, setSelectedUnidadeId] = useState<string | null>(null);
  const [activeNode, setActiveNode] = useState<ArchiveNode | null>(null);
  
  useEffect(() => {
    if (treeData?.hierarchy.children.length && !selectedUnidadeId) {
      const geral = treeData.hierarchy.children.find(c => c.name === "Arquivo Geral");
      if (geral) setSelectedUnidadeId(geral.path.setor_arquivo || null);
      else setSelectedUnidadeId(treeData.hierarchy.children[0].path.setor_arquivo || null);
    }
  }, [treeData, selectedUnidadeId]);

  const handleUnidadeChange = (id: string) => {
    setSelectedUnidadeId(id);
    setActiveNode(null);
  };

  const currentPath = activeNode?.path || (selectedUnidadeId ? { setor_arquivo: selectedUnidadeId } : {});
  const { data: processes, isLoading: isListLoading, refetch: refetchList } = useProcessesInLocation(currentPath);

  
  const [isCaixaModalOpen, setIsCaixaModalOpen] = useState(false);
  const [isUnidadeModalOpen, setIsUnidadeModalOpen] = useState(false);
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false);
  const [selectedProcesso, setSelectedProcesso] = useState<any>(null);
  
  const navigate = useNavigate();

  const selectedUnidade = treeData?.hierarchy.children.find(c => c.path.setor_arquivo === selectedUnidadeId);

  const breadcrumbs = activeNode?.path 
    ? [
        activeNode.path.setor_arquivo,
        activeNode.path.sala ? `Sala ${activeNode.path.sala}` : null,
        activeNode.path.fileira ? `Fileira ${activeNode.path.fileira}` : null,
        activeNode.path.estante ? `Estante ${activeNode.path.estante}` : null,
        activeNode.path.prateleira ? `Prat. ${activeNode.path.prateleira}` : null,
        activeNode.path.caixa ? `Caixa ${activeNode.path.caixa}` : null,
      ].filter(Boolean)
    : [selectedUnidade?.name || "Arquivo Geral"];

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="w-[320px] bg-white rounded-[32px] p-6 shadow-premium border border-border flex flex-col overflow-hidden">
        <div className="space-y-4 mb-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Local de Arquivo</h2>
            {canCreateFileLocation && (
              <Button variant="ghost" size="icon" className="h-6 w-6 rounded-lg text-primary" title="Nova Estrutura" onClick={() => setIsUnidadeModalOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            )}
          </div>
          
          <div className="px-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between rounded-xl border-slate-200 h-11 px-4 text-xs font-bold uppercase tracking-widest">
                  <div className="flex items-center gap-2 truncate">
                    <Archive className="h-3.5 w-3.5 text-primary" />
                    <span className="truncate">{selectedUnidade?.name || "Selecionar Arquivo"}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[272px] rounded-xl">
                {treeData?.hierarchy.children.map(unit => (
                  <DropdownMenuItem 
                    key={unit.id} 
                    onClick={() => handleUnidadeChange(unit.path.setor_arquivo!)}
                    className={cn("flex items-center justify-between py-3", selectedUnidadeId === unit.path.setor_arquivo && "bg-primary-soft text-primary font-bold")}
                  >
                    <span className="text-[11px] uppercase tracking-widest">{unit.name}</span>
                    <Badge variant="secondary" className="text-[9px] h-5">{unit.count}</Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-1">
          {isTreeLoading ? (
            <div className="space-y-3 px-2">
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-5/6 ml-4 rounded-lg" />
              <Skeleton className="h-8 w-4/6 ml-4 rounded-lg" />
            </div>
          ) : selectedUnidade ? (
            <div className="space-y-1">
              <div 
                className={cn(
                  "flex items-center gap-2 px-3 py-2 cursor-pointer rounded-lg text-[11px] font-bold uppercase tracking-widest transition-all",
                  !activeNode ? "bg-primary text-white shadow-soft" : "text-muted-foreground hover:bg-slate-50 hover:text-foreground"
                )}
                onClick={() => setActiveNode(null)}
              >
                <Home className="h-3.5 w-3.5" />
                <span className="flex-1 truncate">Visão Geral</span>
              </div>
              {selectedUnidade.children.map(child => (
                <TreeNode 
                  key={child.id}
                  node={child} 
                  onSelect={setActiveNode} 
                  activeId={activeNode?.id} 
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-center px-4">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Nenhuma unidade selecionada</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { 
              label: "Total Processos", 
              val: selectedUnidadeId ? treeData?.statsBySetor?.[selectedUnidadeId]?.total : treeData?.stats.total, 
              color: "text-foreground" 
            },
            { 
              label: "Com Localização", 
              val: selectedUnidadeId ? treeData?.statsBySetor?.[selectedUnidadeId]?.comLoc : treeData?.stats.comLoc, 
              color: "text-emerald-600" 
            },
            { 
              label: "Sem Localização", 
              val: selectedUnidadeId 
                ? (treeData?.statsBySetor?.[selectedUnidadeId]?.total || 0) - (treeData?.statsBySetor?.[selectedUnidadeId]?.comLoc || 0)
                : treeData?.stats.semLoc, 
              color: "text-rose-600" 
            },
            { 
              label: "Caixas", 
              val: selectedUnidadeId ? treeData?.statsBySetor?.[selectedUnidadeId]?.caixas : treeData?.stats.totalCaixas, 
              color: "text-amber-600" 
            },
          ].map(stat => (
            <div key={stat.label} className="bg-card p-5 rounded-2xl shadow-gold border-2 border-gold/60">
              <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">{stat.label}</p>
              <p className={cn("text-2xl font-black mt-1", stat.color)}>{stat.val ?? 0}</p>
            </div>
          ))}
        </div>


        <div className="bg-white rounded-[32px] shadow-premium border border-border flex-1 flex flex-col overflow-hidden">
          <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-slate-50/30">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                <Home className="h-3 w-3" />
                {breadcrumbs.map((b, i) => (
                  <span key={i} className="flex items-center gap-2">
                    {i > 0 && <ChevronRight className="h-2.5 w-2.5" />}
                    <span className={cn(i === breadcrumbs.length - 1 && "text-primary font-black")}>{b}</span>
                  </span>
                ))}
              </div>
              <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                {activeNode ? activeNode.name : (selectedUnidade?.name || "Arquivo Geral")}
              </h3>
            </div>
            {canCreateFileLocation && (
              <Button 
                onClick={() => {
                  if (!currentPath?.setor_arquivo) {
                    toast.error("Selecione uma estrutura", { description: "Selecione uma estrutura física para adicionar uma caixa." });
                    return;
                  }
                  setIsCaixaModalOpen(true);
                }}
                className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 h-10 px-6 shadow-soft hover:shadow-premium"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar Caixa
              </Button>
            )}

          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {isListLoading ? (
              <div className="p-8 space-y-4">
                <Skeleton className="h-12 w-full rounded-2xl" />
                <Skeleton className="h-12 w-full rounded-2xl" />
                <Skeleton className="h-12 w-full rounded-2xl" />
              </div>
            ) : (
              processes && processes.length > 0 ? (
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-border sticky top-0 z-10 backdrop-blur-sm">
                      <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">ID / Proc.</th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Assunto / Entidade</th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Localização</th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {processes.map((p) => (
                      <tr key={p.id} className="hover:bg-primary-soft/20 transition-colors group">
                        <td className="px-8 py-4">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-slate-400">#{p.id_arquivo || "---"}</span>
                            <span className="font-black text-xs">{p.numero_processo}/{p.ano}</span>
                          </div>
                        </td>
                        <td className="px-8 py-4">
                          <div className="flex flex-col max-w-[250px]">
                            <span className="text-xs font-bold text-slate-700 truncate">{p.assunto}</span>
                            <span className="text-[10px] font-medium text-slate-400 truncate">{(p.entidades as any)?.nome_razao_social || "Sem entidade"}</span>
                          </div>
                        </td>
                        <td className="px-8 py-4">
                          <div className="flex items-center gap-2">
                            <Box className="h-3 w-3 text-slate-300" />
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                              {p.caixa ? `CAIXA ${p.caixa}` : "SEM CAIXA"}
                            </span>
                          </div>
                        </td>
                        <td className="px-8 py-4">
                          <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest border-slate-200 bg-white shadow-xs">
                            {p.status}
                          </Badge>
                        </td>
                        <td className="px-8 py-4">
                          <div className="flex justify-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 rounded-lg hover:bg-white hover:shadow-soft text-slate-400 hover:text-primary"
                              onClick={() => navigate({ to: `/processos/${p.id}` as any })}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canCreateFileLocation && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400">
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="rounded-2xl border-slate-100 shadow-premium p-1.5 min-w-[160px]">
                                <DropdownMenuItem className="text-[10px] font-bold uppercase tracking-widest gap-2 cursor-pointer rounded-lg" onClick={() => {
                                  setSelectedProcesso(p);
                                  setIsLabelModalOpen(true);
                                }}>
                                  <QrCode className="h-3.5 w-3.5 text-primary" /> Etiqueta QR
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <MoveProcessoModal processo={p} onSuccess={() => {
                                    refetchTree();
                                    refetchList();
                                  }} />
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-muted-foreground animate-in fade-in duration-700">
                  <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                    <Archive className="h-10 w-10 text-slate-200" />
                  </div>
                  <p className="text-sm font-black uppercase tracking-[0.2em]">Nenhum item nesta pasta</p>
                  <p className="text-xs mt-2 text-slate-400">Selecione outra localização ou adicione um novo processo.</p>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      <CreateUnidadeModal
        open={isUnidadeModalOpen}
        onOpenChange={setIsUnidadeModalOpen}
        onSuccess={refetchTree}
      />

      <CreateCaixaModal 
        open={isCaixaModalOpen} 
        onOpenChange={setIsCaixaModalOpen} 
        initialPath={currentPath}
        onSuccess={refetchTree}
      />
      
      <LabelModal 
        open={isLabelModalOpen} 
        onOpenChange={setIsLabelModalOpen} 
        processo={selectedProcesso} 
      />
    </div>
  );
}
