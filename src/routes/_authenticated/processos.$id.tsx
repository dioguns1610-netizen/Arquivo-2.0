import { memo, useState, useMemo, useCallback } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { 
  FileText, 
  Building2, 
  MapPin, 
  History as HistoryIcon, 
  ArrowLeftRight,
  ArrowLeft,
  Edit,
  Save,
  Plus,
  X,
  Download,
  ExternalLink,
  Calendar,
  User,
  Hash,
  Box,
  FileDigit,
  ShieldCheck,
  Loader2,
  DollarSign,
  AlertCircle

} from "lucide-react";
import { MaskedInput } from "@/components/MaskedInput";
import { Autocomplete } from "@/components/Autocomplete";
import { useDynamicSearch } from "@/hooks/use-dynamic-search";

import { Button } from "@/components/ui/button";
import { useProcesso } from "@/hooks/use-processo";
import { useConfiguracoesDinamicas } from "@/hooks/use-configuracoes-dinamicas";
import { useEntidades } from "@/hooks/use-entidades";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAction } from "@/lib/auth-utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { RouteError } from "@/components/RouteError";
import { useAuth } from "@/hooks/use-auth";


export const Route = createFileRoute("/_authenticated/processos/$id")({
  component: DetalheProcesso,
  errorComponent: RouteError,
});

function DetalheProcesso() {
  const queryClient = useQueryClient();
  const { id } = Route.useParams();
  const { data, isLoading, refetch } = useProcesso(id);
  const { data: configs } = useConfiguracoesDinamicas();
  const { searchEntidades, searchUniqueValues } = useDynamicSearch();
  const { data: entidadesData } = useEntidades();
  const entidades = entidadesData || [];
  const { data: unidades } = useQuery({
    queryKey: ["unidades-arquivo"],
    queryFn: async () => {
      const { data, error } = await supabase.from("unidades_arquivo").select("*").order("nome");
      if (error) throw error;
      return data;
    }
  });
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [justificativa, setJustificativa] = useState("");
  const [editedData, setEditedData] = useState<any>(null);
  const navigate = useNavigate();
  const { permissions } = useAuth();

  if (isLoading) return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-[400px] w-full rounded-2xl" />
    </div>
  );

  const { processo, documentos, movimentacoes, historico } = data || {};
  if (!processo) return <div>Processo não encontrado</div>;

  const handleEdit = () => {
    if (processo.status?.toLowerCase() === "retirado") {
      toast.error("Processo bloqueado", { 
        description: "Não é possível editar os dados deste processo pois ele está com status de RETIRADO do arquivo.",
        icon: <AlertCircle className="w-5 h-5 text-destructive" />
      });
      return;
    }
    // Reaproveita o mesmo fluxo em etapas do cadastro para reduzir falhas na edição
    navigate({ to: "/processos/novo", search: { id: processo.id } });
  };





  const handleCancel = () => {
    setIsEditing(false);
    setJustificativa("");
    setEditedData(null);
  };

  const handleSave = async () => {
    if (!justificativa) {
      toast.error("Justificativa necessária", { description: "O campo justificativa deve ser preenchido para salvar as alterações!" });
      return;
    }

    setIsSaving(true);
    try {
      const updateData = { ...editedData };
      if (updateData.valor_estimado !== null && updateData.valor_estimado !== undefined && updateData.valor_estimado !== "") {
        updateData.valor_estimado = parseInt(String(updateData.valor_estimado), 10) / 100;
      }
      if (Array.isArray(updateData.numero_empenho)) {
        updateData.numero_empenho = updateData.numero_empenho.filter(Boolean);
      }
      const { id: _, entidades: __, profiles: ___, id_arquivo: ____, id_legado: _____, created_at: ______, updated_at: _______, ...finalUpdateData } = updateData;
      
      // Calculate changes for history
      const changes = [];
      for (const key in finalUpdateData) {
        if (JSON.stringify(finalUpdateData[key]) !== JSON.stringify((processo as any)[key])) {
          changes.push({
            processo_id: processo.id,
            campo: key,
            valor_anterior: String((processo as any)[key] || ""),
            valor_novo: String(finalUpdateData[key] || ""),
            justificativa,
            user_name: (await supabase.auth.getSession()).data.session?.user?.email
          });
        }
      }

      const { error } = await supabase
        .from("processos")
        .update(finalUpdateData)
        .eq("id", id);

      if (error) throw error;

      if (changes.length > 0) {
        await supabase.from("historico_alteracoes").insert(changes);
        
        // Audit log
        await logAction({
          action: "UPDATE",
          tabela: "processos",
          registro_id: id,
          justificativa,
          metadata: { changes }
        });
      }

      toast.success("Alterações salvas com sucesso");
      setIsEditing(false);
      setJustificativa("");
      queryClient.invalidateQueries({ queryKey: ["processos"] });
      queryClient.invalidateQueries({ queryKey: ["processo", id] });
      refetch();
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const InfoItem = ({ label, value, field, icon: Icon }: any) => (
    <div className="space-y-1.5 group p-3 rounded-xl hover:bg-slate-50 transition-colors">
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
        {Icon && <Icon className="h-3 w-3 text-primary/60" />}
        {label}
      </div>
      {isEditing && field ? (
        field === "valor_estimado" ? (
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-muted-foreground">R$</span>
            <MaskedInput 
              mask="currency"
              value={editedData[field] ? Math.round(Number(editedData[field]) * 100).toString() : ""} 
              onChange={(e) => setEditedData({ ...editedData, [field]: e.target.value })}
              className="h-9 pl-8 rounded-lg font-bold w-full"
              maxLength={20}
            />
          </div>
        ) : field === "secretaria_empenho" ? (
          <Autocomplete
            fetchOptions={(q) => searchUniqueValues("processos", "secretaria_empenho", q)}
            options={(configs?.secretarias || []).map(s => ({ label: s, value: s }))}
            value={editedData[field] || ""}
            onChange={(v) => setEditedData({ ...editedData, [field]: v })}
            className="w-full"
            allowCustom={true}
          />
        ) : field === "tipo_processo" ? (
          <Autocomplete
            fetchOptions={(q) => searchUniqueValues("processos", "tipo_processo", q)}
            options={(configs?.tipos_processo || []).map(t => ({ label: t, value: t }))}
            value={editedData[field] || ""}
            onChange={(v) => setEditedData({ ...editedData, [field]: v })}
            className="w-full"
            allowCustom={true}
          />
        ) : field === "unidade_id" ? (
          <Select 
            onValueChange={(v) => setEditedData({ ...editedData, [field]: v })} 
            value={editedData[field] || ""}
          >
            <SelectTrigger className="h-9 rounded-lg font-bold w-full text-left">
              <SelectValue placeholder="Selecione..." />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {unidades?.map(u => (
                <SelectItem key={u.id} value={u.id}>{u.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : field === "numero_empenho" ? (
          <div className="space-y-2">
            {(Array.isArray(editedData[field]) ? editedData[field] : [editedData[field] || ""]).map((val: string, idx: number) => (
              <div key={idx} className="flex gap-2">
                <Input
                  value={val}
                  onChange={(e) => {
                    const newArray = [...(Array.isArray(editedData[field]) ? editedData[field] : [editedData[field] || ""])];
                    newArray[idx] = e.target.value;
                    setEditedData({ ...editedData, [field]: newArray });
                  }}
                  className="h-9 rounded-lg font-bold w-full"
                />
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="icon" 
                  className="h-9 w-9 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    const newArray = (Array.isArray(editedData[field]) ? editedData[field] : [editedData[field] || ""]).filter((_: any, i: number) => i !== idx);
                    setEditedData({ ...editedData, [field]: newArray });
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              className="w-full h-8 text-[10px] font-bold uppercase"
              onClick={() => {
                const current = Array.isArray(editedData[field]) ? editedData[field] : [editedData[field] || ""];
                setEditedData({ ...editedData, [field]: [...current, ""] });
              }}
            >
              <Plus className="w-3 h-3 mr-1" /> Adicionar
            </Button>
          </div>
        ) : (
          <Input
            type={field.includes('data') ? 'date' : 'text'}
            value={editedData[field] || ""}
            onChange={(e) => setEditedData({ ...editedData, [field]: e.target.value })}
            className="h-9 rounded-lg font-bold w-full"
            maxLength={400}
          />
        )
      ) : (

        <p className="text-sm font-bold text-foreground break-words whitespace-normal">{value || "---"}</p>
      )}
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/processos" })} className="rounded-xl h-10 w-10">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-foreground uppercase tracking-tight">
                Processo {processo.numero_processo}/{processo.ano}
              </h1>
              <Badge className="bg-primary shadow-soft uppercase text-[10px] font-black tracking-widest">
                {processo.status}
              </Badge>
            </div>
            <p className="text-muted-foreground font-medium text-xs flex items-center gap-1.5">
              <Hash className="h-3 w-3" /> ID Arquivo: {processo.id_arquivo || "N/A"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={handleCancel} disabled={isSaving} className="rounded-xl font-bold uppercase tracking-widest text-xs h-10">
                <X className="mr-2 h-4 w-4" /> Cancelar
              </Button>
              <Button onClick={handleSave} disabled={isSaving} className="rounded-xl font-black uppercase tracking-widest text-xs h-10 bg-success hover:bg-success/90">
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Salvar
              </Button>
            </>
          ) : (
            <>
              {permissions?.canCreateProcess && (
                <Button onClick={handleEdit} className="rounded-xl font-black uppercase tracking-widest text-xs h-10 shadow-soft">
                  <Edit className="mr-2 h-4 w-4" /> Editar Processo
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {isEditing && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl animate-in slide-in-from-top-2 duration-300">
          <Label className="text-[10px] font-black uppercase tracking-widest text-amber-700 mb-2 block">Justificativa da Alteração*</Label>
          <Textarea 
            placeholder="Descreva o motivo desta edição..." 
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            className="bg-white border-amber-200 focus:ring-amber-500 rounded-xl font-medium"
          />
        </div>
      )}

      {/* Main Content */}
      <Tabs defaultValue="principal" className="w-full">
        <TabsList className="bg-white p-1 rounded-2xl shadow-soft border border-border h-14 w-full justify-start overflow-x-auto">
          <TabsTrigger value="principal" className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 data-[state=active]:bg-primary-soft data-[state=active]:text-primary h-11 px-6">
            <FileText className="h-4 w-4" /> Dados Principais
          </TabsTrigger>
          <TabsTrigger value="administrativo" className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 data-[state=active]:bg-primary-soft data-[state=active]:text-primary h-11 px-6">
            <Building2 className="h-4 w-4" /> Administrativo
          </TabsTrigger>
          <TabsTrigger value="localizacao" className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 data-[state=active]:bg-primary-soft data-[state=active]:text-primary h-11 px-6">
            <MapPin className="h-4 w-4" /> Localização
          </TabsTrigger>
          <TabsTrigger value="movimentacoes" className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 data-[state=active]:bg-primary-soft data-[state=active]:text-primary h-11 px-6">
            <ArrowLeftRight className="h-4 w-4" /> Movimentações
          </TabsTrigger>
          <TabsTrigger value="historico" className="rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 data-[state=active]:bg-primary-soft data-[state=active]:text-primary h-11 px-6">
            <HistoryIcon className="h-4 w-4" /> Histórico
          </TabsTrigger>
        </TabsList>

        <div className="mt-6">
          <TabsContent value="principal" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-8 bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60">
                <h3 className="text-sm font-black uppercase tracking-widest text-foreground mb-6 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" /> Descrição e Assunto
                </h3>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Assunto</Label>
                    {isEditing ? (
                      <Input
                        value={editedData.assunto || ""}
                        onChange={(e) => setEditedData({ ...editedData, assunto: e.target.value })}
                        className="h-12 rounded-xl font-bold w-full"
                        maxLength={400}
                      />
                    ) : (
                      <p className="text-lg font-black text-slate-700">{processo.assunto || "Sem assunto registrado"}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Descrição Detalhada</Label>
                    {isEditing ? (
                      <Textarea value={editedData.descricao || ""} onChange={(e) => setEditedData({ ...editedData, descricao: e.target.value })} className="min-h-[150px] rounded-xl font-medium" />
                    ) : (
                      <p className="text-sm text-slate-500 leading-relaxed font-medium bg-slate-50 p-4 rounded-2xl border border-slate-100 italic">
                        {processo.descricao || "Nenhuma descrição disponível para este processo."}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-10">
                  <h3 className="text-sm font-black uppercase tracking-widest text-foreground mb-6 flex items-center gap-2">
                    <FileDigit className="h-5 w-5 text-primary" /> Documentos Anexados
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {documentos?.map((doc: any) => (
                      <div key={doc.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 bg-white rounded-xl shadow-soft flex items-center justify-center">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-700 truncate max-w-[150px]">{doc.nome}</p>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase">{doc.tipo_documental || "Geral"}</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" asChild className="h-8 w-8 rounded-lg hover:bg-primary-soft hover:text-primary">
                          <a href={doc.url} target="_blank" rel="noopener noreferrer"><Download className="h-4 w-4" /></a>
                        </Button>
                      </div>
                    ))}
                    {!documentos?.length && (
                      <div className="col-span-2 text-center py-8 border-2 border-dashed border-slate-100 rounded-3xl">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest italic">Nenhum anexo encontrado</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 space-y-6">
                <div className="bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60">
                  <h3 className="text-sm font-black uppercase tracking-widest text-foreground mb-6 flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" /> Entidade Relacionada
                  </h3>
                  {isEditing ? (
                    <div className="space-y-4">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Vincular Entidade</Label>
                      <Autocomplete
                        fetchOptions={searchEntidades}
                        options={entidades.map((e: any) => ({ label: e.nome_razao_social, value: e.id }))}
                        value={editedData.entidade_id || ""}
                        onChange={(v) => setEditedData({ ...editedData, entidade_id: v })}
                        className="w-full"
                        allowCustom={true}
                      />
                    </div>
                  ) : processo.entidades ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-primary-soft/50 rounded-2xl border border-primary-soft">
                        <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-1">Nome/Razão Social</p>
                        <p className="text-sm font-black text-primary">{processo.entidades.nome_razao_social}</p>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        <InfoItem label="Documento" value={processo.entidades.documento} />
                        <InfoItem label="Cidade/UF" value={`${processo.entidades.cidade || "---"} / ${processo.entidades.uf || "---"}`} />
                        <InfoItem label="Telefone" value={processo.entidades.telefone} />
                        <InfoItem label="E-mail" value={processo.entidades.email} />
                      </div>
                      <Button variant="outline" className="w-full rounded-xl font-bold uppercase tracking-widest text-[10px] h-10">
                        <ExternalLink className="mr-2 h-3 w-3" /> Ver Entidade
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-muted-foreground italic">Nenhuma entidade vinculada.</p>
                  )}
                </div>

                <div className="bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60">
                  <h3 className="text-sm font-black uppercase tracking-widest text-foreground mb-6 flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" /> Criado por
                  </h3>
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center font-black text-slate-400">
                      {(processo.profiles as any)?.full_name?.substring(0, 2).toUpperCase() || "??"}
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-700">{(processo.profiles as any)?.full_name || "Sistema"}</p>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        {processo.created_at ? format(new Date(processo.created_at), "dd 'de' MMMM, yyyy", { locale: ptBR }) : "---"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="administrativo" className="animate-in fade-in duration-300">
            <div className="bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10">
                <InfoItem label="Secretaria/Empenho" value={processo.secretaria_empenho} field="secretaria_empenho" icon={Building2} />
                <InfoItem label="Responsável" value={processo.responsavel} field="responsavel" icon={User} />
                <InfoItem label="Valor Estimado" value={processo.valor_estimado ? `R$ ${Number(processo.valor_estimado).toLocaleString('pt-BR')}` : "---"} field="valor_estimado" icon={DollarSign} />
                <InfoItem label="Número Contrato" value={processo.numero_contrato} field="numero_contrato" icon={FileText} />
                <InfoItem label="Número Empenho" value={Array.isArray(processo.numero_empenho) ? processo.numero_empenho.filter(Boolean).join(", ") : processo.numero_empenho} field="numero_empenho" icon={FileText} />
                <InfoItem label="Data de Empenho" value={processo.data_empenho ? format(new Date(processo.data_empenho), "dd/MM/yyyy") : "---"} field="data_empenho" icon={Calendar} />
                <InfoItem label="Data do Contrato" value={processo.data_contrato ? format(new Date(processo.data_contrato), "dd/MM/yyyy") : "---"} field="data_contrato" icon={Calendar} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="localizacao" className="animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-8 bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60">
                <h3 className="text-sm font-black uppercase tracking-widest text-foreground mb-8 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" /> Endereçamento Físico
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  <div className="space-y-1.5 group p-3 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                      <Building2 className="h-3 w-3 text-primary/60" />
                      Estrutura Física
                    </div>
                    <p className="text-sm font-bold text-foreground break-words whitespace-normal">{processo.setor_arquivo || "---"}</p>
                    <p className="text-[10px] text-muted-foreground italic">O responsável acompanha automaticamente a estrutura física. Edite pela tela de edição do processo.</p>
                  </div>
                  <InfoItem 
                    label="Unidade de Arquivo" 
                    value={unidades?.find(u => u.id === processo.unidade_id)?.nome || "---"} 
                    field="unidade_id" 
                    icon={Building2} 
                  />
                  <InfoItem label="Sala/Galpão" value={processo.sala_galpao} field="sala_galpao" icon={MapPin} />
                  <InfoItem label="Fileira" value={processo.fileira} field="fileira" icon={MapPin} />
                  <InfoItem label="Estante" value={processo.estante} field="estante" icon={MapPin} />
                  <InfoItem label="Prateleira" value={processo.prateleira} field="prateleira" icon={MapPin} />
                  <InfoItem label="Caixa" value={processo.caixa} field="caixa" icon={Box} />
                  <InfoItem label="Pasta/Volume" value={processo.volume} field="volume" icon={FileText} />
                </div>

                <div className="mt-12 p-6 bg-slate-900 rounded-[24px] text-white flex items-center justify-between shadow-soft">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">Código de Localização Automatizado</p>
                    <p className="text-3xl font-black tracking-tighter text-blue-400">
                      {processo.codigo_localizacao_auto || "SEM LOCALIZAÇÃO"}
                    </p>
                  </div>
                  <div className="h-20 w-20 bg-white p-1 rounded-xl">
                    <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${processo.id}`} alt="QR Code" className="w-full h-full" />
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 bg-card rounded-3xl p-8 shadow-gold border-2 border-gold/60 flex flex-col items-center justify-center text-center">
                <Box className="h-16 w-16 text-primary/20 mb-4" />
                <h4 className="text-sm font-black uppercase tracking-widest text-foreground">Status Físico</h4>
                <Badge className="mt-2 bg-orange-100 text-orange-700 hover:bg-orange-100 uppercase text-[10px] font-black tracking-[0.15em] px-4 py-1 rounded-full">
                  {processo.status_arquivo_fisico?.replace('_', ' ') || "NO ARQUIVO"}
                </Badge>
                <p className="mt-4 text-[10px] font-medium text-muted-foreground italic leading-relaxed">
                  Este status é atualizado automaticamente conforme as movimentações de retirada e devolução.
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="movimentacoes" className="animate-in fade-in duration-300">
            <div className="bg-card rounded-3xl shadow-gold border-2 border-gold/60 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-border">
                  <tr>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tipo</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Responsável</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Data/Hora</th>
                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {movimentacoes?.map((mov: any) => (
                    <tr key={mov.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <Badge className={cn(
                          "uppercase text-[10px] font-black tracking-widest",
                          mov.tipo_movimentacao === "Retirada" ? "bg-orange-100 text-orange-700" : "bg-emerald-100 text-emerald-700"
                        )}>
                          {mov.tipo_movimentacao}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs font-bold text-slate-700">{mov.profiles?.full_name || "Sistema"}</td>
                      <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                        {format(new Date(mov.created_at), "dd/MM/yy 'às' HH:mm")}
                      </td>
                      <td className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{mov.status}</td>
                    </tr>
                  ))}
                  {!movimentacoes?.length && (
                    <tr><td colSpan={4} className="px-6 py-12 text-center text-xs font-medium text-muted-foreground italic">Sem histórico de movimentações para este processo.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="historico" className="animate-in fade-in duration-300">
            <div className="space-y-4">
              {historico?.map((h: any) => (
                <div key={h.id} className="bg-card rounded-2xl p-6 shadow-gold border-2 border-gold/60 relative overflow-hidden group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-primary/20 group-hover:bg-primary transition-colors" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] font-black uppercase tracking-widest text-primary">Campo: {h.campo}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold text-slate-400 line-through decoration-slate-300">{h.valor_anterior || "vazio"}</span>
                        <ArrowLeftRight className="h-3 w-3 text-slate-300" />
                        <span className="text-xs font-black text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">{h.valor_novo}</span>
                      </div>
                      <p className="text-[10px] font-medium text-slate-500 italic mt-2">"{h.justificativa}"</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-foreground">{h.user_name}</p>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">{format(new Date(h.created_at), "dd/MM/yy 'às' HH:mm")}</p>
                    </div>
                  </div>
                </div>
              ))}
              {!historico?.length && (
                <div className="text-center py-12 bg-white rounded-3xl border border-border shadow-soft">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest italic">Nenhuma alteração registrada</p>
                </div>
              )}
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>

  );
}
