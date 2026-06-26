import { memo, useState, useEffect, useMemo, useCallback } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useForm, Controller, useFieldArray } from "react-hook-form";
import { MaskedInput } from "@/components/MaskedInput";
import { Autocomplete } from "@/components/Autocomplete";
import { useConfiguracoesDinamicas } from "@/hooks/use-configuracoes-dinamicas";
import { useDynamicSearch } from "@/hooks/use-dynamic-search";
import { useEntidades } from "@/hooks/use-entidades";
import { zodResolver } from "@hookform/resolvers/zod";
import { 
  Plus, 
  ChevronRight, 
  ChevronLeft, 
  Check, 
  Search,
  Building2,
  Calendar,
  DollarSign,
  MapPin,
  Upload,
  FileText,
  Loader2,
  X,
  AlertCircle,
  Home,
  RefreshCw
} from "lucide-react";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { processoSchema, ProcessoFormData } from "@/lib/validations/processo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAction } from "@/lib/auth-utils";
import { useDropzone } from "react-dropzone";

export const Route = createFileRoute("/_authenticated/processos/novo")({
  component: NovoProcesso,
  validateSearch: (search: Record<string, unknown>): { id?: string } => {
    return { id: typeof search.id === "string" ? search.id : undefined };
  },
});

const STEPS = [
  { id: 1, title: "Principal", icon: FileText },
  { id: 2, title: "Administrativo", icon: Building2 },
  { id: 3, title: "Localização", icon: MapPin },
  { id: 4, title: "Anexos", icon: Upload },
  { id: 5, title: "Revisão", icon: Check },
];

function NovoProcesso() {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const { data: entidadesData } = useEntidades();
  const entidades = entidadesData || [];
  const { data: configs } = useConfiguracoesDinamicas();
  const { data: unidades } = useQuery({
    queryKey: ["unidades-arquivo"],
    queryFn: async () => {
      const { data, error } = await supabase.from("unidades_arquivo").select("*").order("nome");
      if (error) throw error;
      return data;
    }
  });
  const { searchEntidades, searchUniqueValues } = useDynamicSearch();
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const navigate = useNavigate();
  const { id: editId } = Route.useSearch();
  const isEditMode = !!editId;
  const [justificativa, setJustificativa] = useState("");
  const [originalProcesso, setOriginalProcesso] = useState<any>(null);

  const form = useForm<ProcessoFormData>({
    resolver: zodResolver(processoSchema),
    defaultValues: {
      status: "cadastrado",
      ano: new Date().getFullYear().toString(),
      data_empenho: new Date().toISOString().split("T")[0],
      numero_processo: "",
      tipo_processo: "",
      assunto: "",
      entidade_id: "",
      secretaria_empenho: "",
      setor_arquivo: "",
      numero_empenho: [""]
    }
  });

  // Edit mode: load existing process and prefill the wizard
  useEffect(() => {
    if (!editId) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("processos")
        .select("*")
        .eq("id", editId)
        .single();
      if (error || !data || !active) return;
      if (data.status?.toLowerCase() === "retirado") {
        toast.error("Processo bloqueado", {
          description: "Não é possível editar um processo com status RETIRADO do arquivo.",
        });
        navigate({ to: "/processos/$id", params: { id: editId } });
        return;
      }
      setOriginalProcesso(data);
      form.reset({
        numero_processo: data.numero_processo ?? "",
        ano: data.ano != null ? String(data.ano) : "",
        tipo_processo: data.tipo_processo ?? "",
        assunto: data.assunto ?? "",
        descricao: data.descricao ?? "",
        entidade_id: data.entidade_id ?? "",
        secretaria_empenho: data.secretaria_empenho ?? "",
        data_empenho: data.data_empenho ?? "",
        data_contrato: data.data_contrato ?? "",
        numero_contrato: data.numero_contrato ?? "",
        numero_empenho: Array.isArray(data.numero_empenho) && data.numero_empenho.length > 0 ? data.numero_empenho : [""],
        valor_estimado: data.valor_estimado != null ? Math.round(Number(data.valor_estimado) * 100).toString() : "",
        status: data.status ?? "cadastrado",
        setor_arquivo: data.setor_arquivo ?? "",
        responsavel: data.responsavel ?? "",
        sala_galpao: data.sala_galpao ?? "",
        fileira: data.fileira ?? "",
        estante: data.estante ?? "",
        prateleira: data.prateleira ?? "",
        caixa: data.caixa ?? "",
        volume: data.volume ?? "",
      } as any);
    })();
    return () => { active = false; };
  }, [editId]);

  const numeroProcesso = form.watch("numero_processo");
  const ano = form.watch("ano");

  useEffect(() => {
    const checkDuplicate = async () => {
      if (!numeroProcesso || !ano || ano.length < 4) {
        setIsDuplicate(false);
        return;
      }
      
      setCheckingDuplicate(true);
      try {
        const { data, error } = await supabase
          .from("processos")
          .select("id")
          .eq("numero_processo", numeroProcesso)
          .eq("ano", parseInt(ano))
          .maybeSingle();
        
        if (error) throw error;
        // In edit mode, the process matching itself is not a duplicate
        setIsDuplicate(!!data && data.id !== editId);
      } catch (err) {
        console.error("Erro ao verificar duplicidade:", err);
      } finally {
        setCheckingDuplicate(false);
      }
    };

    const timer = setTimeout(checkDuplicate, 600);
    return () => clearTimeout(timer);
  }, [numeroProcesso, ano, editId]);

  const { fields: empenhoFields, append: appendEmpenho, remove: removeEmpenho } = useFieldArray({
    control: form.control as any,
    name: "numero_empenho"
  });

  const { onDrop } = {
    onDrop: (acceptedFiles: File[]) => {
      const validFiles = acceptedFiles.filter(file => {
        if (file.size > 50 * 1024 * 1024) {
          toast.warning(`Arquivo ${file.name} ignorado por exceder 50MB`);
          return false;
        }
        return true;
      });
      setFiles(prev => [...prev, ...validFiles]);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop });


  const nextStep = async () => {
    if (currentStep === 1 && isDuplicate) {
      toast.error("Processo já cadastrado", { description: "Não é possível prosseguir com um número de processo e ano que já existem." });
      return;
    }
    // Validar campos do passo atual antes de prosseguir
    const fieldsByStep: Record<number, (keyof ProcessoFormData)[]> = {
      1: ["numero_processo", "ano", "tipo_processo", "entidade_id", "assunto"],
      2: ["secretaria_empenho", "data_empenho", "status"],
      3: ["setor_arquivo", "sala_galpao"],
    };

    const currentFields = fieldsByStep[currentStep];
    if (currentFields) {
      const isValid = await form.trigger(currentFields);
      if (!isValid) {
        toast.warning("Campos pendentes", {
          description: "Verifique os campos obrigatórios deste passo antes de prosseguir.",
          icon: <AlertCircle className="w-5 h-5 text-amber-500" />
        });
        return;
      }
    }
    setCurrentStep(prev => prev + 1);
  };


  const prevStep = () => setCurrentStep(prev => prev - 1);

  const onSubmit = async (data: ProcessoFormData) => {
    setIsSubmitting(true);
    try {
      // 1. Resolve entity
      let entityId = data.entidade_id;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entityId);
      
      if (!isUuid && entityId) {
        // Create new entity if it doesn't exist (search by name first to be safe)
        const { data: existingEnt } = await supabase
          .from("entidades")
          .select("id")
          .ilike("nome_razao_social", entityId)
          .maybeSingle();
          
        if (existingEnt) {
          entityId = existingEnt.id;
        } else {
          const { data: newEnt, error: entError } = await supabase
            .from("entidades")
            .insert({ nome_razao_social: entityId })
            .select()
            .single();
            
          if (entError) throw entError;
          entityId = newEnt.id;
        }
      }

      // ===== EDIT MODE: update existing process (same flow as registration) =====
      if (isEditMode && editId) {
        if (!justificativa.trim()) {
          toast.error("Justificativa necessária", { description: "Informe o motivo da edição na etapa de Revisão antes de salvar." });
          setCurrentStep(STEPS.length);
          setIsSubmitting(false);
          return;
        }

        const finalUpdateData: Record<string, any> = {
          numero_processo: data.numero_processo,
          ano: parseInt(data.ano),
          tipo_processo: data.tipo_processo,
          assunto: data.assunto,
          descricao: data.descricao,
          entidade_id: entityId,
          secretaria_empenho: data.secretaria_empenho,
          data_empenho: data.data_empenho,
          data_contrato: data.data_contrato || null,
          numero_contrato: data.numero_contrato || null,
          numero_empenho: data.numero_empenho?.filter(Boolean) || [],
          valor_estimado: data.valor_estimado ? parseInt(data.valor_estimado, 10) / 100 : null,
          status: data.status,
          setor_arquivo: data.setor_arquivo,
          responsavel: data.responsavel || null,
          sala_galpao: data.sala_galpao || null,
          fileira: data.fileira || null,
          estante: data.estante || null,
          prateleira: data.prateleira || null,
          caixa: data.caixa || null,
          volume: data.volume || null,
        };

        const userEmail = (await supabase.auth.getSession()).data.session?.user?.email;
        const changes = [];
        for (const key in finalUpdateData) {
          if (JSON.stringify(finalUpdateData[key]) !== JSON.stringify((originalProcesso ?? {})[key])) {
            changes.push({
              processo_id: editId,
              campo: key,
              valor_anterior: String((originalProcesso ?? {})[key] ?? ""),
              valor_novo: String(finalUpdateData[key] ?? ""),
              justificativa,
              user_name: userEmail,
            });
          }
        }

        const { error: updError } = await supabase
          .from("processos")
          .update(finalUpdateData as any)
          .eq("id", editId);
        if (updError) throw updError;

        if (changes.length > 0) {
          await supabase.from("historico_alteracoes").insert(changes);
        }

        // Upload any newly added files
        if (files.length > 0) {
          for (const file of files) {
            const filePath = `${editId}/${file.name}`;
            const { error: uploadError } = await supabase.storage.from("documentos").upload(filePath, file, { upsert: true });
            if (!uploadError) {
              const { data: urlData } = supabase.storage.from("documentos").getPublicUrl(filePath);
              await supabase.from("documentos").insert({
                processo_id: editId,
                nome: file.name,
                url: urlData.publicUrl,
                tamanho_bytes: file.size,
                mime_type: file.type,
                uploaded_by: (await supabase.auth.getSession()).data.session?.user?.id,
              });
            }
          }
        }

        await logAction({
          action: "UPDATE",
          tabela: "processos",
          registro_id: editId,
          justificativa,
          metadata: { changes },
        });

        toast.success("Processo atualizado com sucesso!");
        queryClient.invalidateQueries({ queryKey: ["processos"] });
        queryClient.invalidateQueries({ queryKey: ["processo", editId] });
        navigate({ to: "/processos/$id", params: { id: editId } });
        setIsSubmitting(false);
        return;
      }

      const { data: existing } = await supabase
        .from("processos")
        .select("id")
        .eq("numero_processo", data.numero_processo)
        .eq("ano", parseInt(data.ano))
        .maybeSingle();

      if (existing) {
        toast.error("Informação repetida", { description: `O processo ${data.numero_processo}/${data.ano} já está cadastrado no sistema.` });
        setCurrentStep(1);
        setIsSubmitting(false);
        return;
      }

      // 3. Insert process
      const { data: newProcesso, error: procError } = await supabase
        .from("processos")
        .insert({
          ...data,
          entidade_id: entityId,
          ano: parseInt(data.ano),
          numero_empenho: data.numero_empenho?.filter(Boolean) || [],
          valor_estimado: data.valor_estimado ? parseInt(data.valor_estimado, 10) / 100 : null,
          created_by: (await supabase.auth.getSession()).data.session?.user?.id
        })
        .select()
        .single();

      if (procError) throw procError;

      // 3. Upload files & create document records
      if (files.length > 0) {
        for (const file of files) {
          const filePath = `${newProcesso.id}/${file.name}`;
          const { error: uploadError } = await supabase.storage
            .from("documentos")
            .upload(filePath, file);

          if (!uploadError) {
            const { data: urlData } = supabase.storage.from("documentos").getPublicUrl(filePath);
            await supabase.from("documentos").insert({
              processo_id: newProcesso.id,
              nome: file.name,
              url: urlData.publicUrl,
              tamanho_bytes: file.size,
              mime_type: file.type,
              uploaded_by: (await supabase.auth.getSession()).data.session?.user?.id
            });
          }
        }
      }

      // 4. Audit Log
      await logAction({
        action: "INSERT",
        tabela: "processos",
        registro_id: newProcesso.id,
        metadata: { ...data }
      });

      toast.success("Processo cadastrado com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["processos"] });
      setShowSuccessModal(true);
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight">{isEditMode ? "Editar Processo" : "Novo Processo"}</h1>
          <p className="text-muted-foreground font-medium text-sm">{isEditMode ? "Atualize as informações seguindo as mesmas etapas do cadastro" : "Preencha as informações para registrar o documento"}</p>
        </div>
        <Button variant="ghost" className="font-bold uppercase tracking-widest text-xs" onClick={() => navigate({ to: "/processos" })}>
          Cancelar
        </Button>
      </div>

      {/* Stepper */}
      <div className="bg-card rounded-[32px] p-8 shadow-gold border-2 border-gold/60">
        <div className="flex justify-between items-center relative mb-12">
          <div className="absolute h-1 w-full bg-slate-100 top-1/2 -translate-y-1/2 z-0" />
          <div 
            className="absolute h-1 bg-primary top-1/2 -translate-y-1/2 z-0 transition-all duration-500" 
            style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * 100}%` }}
          />
          
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isCompleted = currentStep > step.id;
            const isActive = currentStep === step.id;

            return (
              <div key={step.id} className="relative z-10 flex flex-col items-center group">
                <div className={cn(
                  "h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-300 border-4",
                  isCompleted ? "bg-primary border-primary text-white shadow-soft" : 
                  isActive ? "bg-white border-primary text-primary shadow-soft" : 
                  "bg-white border-slate-100 text-slate-300"
                )}>
                  {isCompleted ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </div>
                <span className={cn(
                  "absolute -bottom-7 text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}>
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>

        <form onSubmit={form.handleSubmit(onSubmit as any)} className="mt-8">
          {/* Step 1: Principal */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Número do Processo <span className="text-destructive">*</span></Label>
                <div className="relative">
                  <Input {...form.register("numero_processo")} placeholder="Ex: 12345" className={cn("h-12 rounded-xl", isDuplicate && "border-destructive focus-visible:ring-destructive")} maxLength={20} />
                  {checkingDuplicate && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />}
                </div>
                {isDuplicate && <p className="text-[10px] font-bold text-destructive uppercase flex items-center gap-1 mt-1"><AlertCircle className="w-3 h-3" /> Este processo já existe no sistema</p>}
                {form.formState.errors.numero_processo && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.numero_processo.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Ano <span className="text-destructive">*</span></Label>
                <Input {...form.register("ano")} placeholder="2024" className="h-12 rounded-xl" maxLength={20} />
                {form.formState.errors.ano && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.ano.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Tipo de Processo <span className="text-destructive">*</span></Label>
                <Controller
                  name="tipo_processo"
                  control={form.control}
                  render={({ field }) => (
                    <Autocomplete
                      fetchOptions={(q) => searchUniqueValues("processos", "tipo_processo", q)}
                      options={(configs?.tipos_processo || ["Licitação", "Recursos Humanos", "Administrativo", "Jurídico"]).map(t => ({ label: t, value: t }))}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Busque ou digite o tipo..."
                      allowCustom={true}
                      maxLength={400}
                    />
                  )}
                />
                {form.formState.errors.tipo_processo && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.tipo_processo.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Entidade <span className="text-destructive">*</span></Label>
                <Controller
                  name="entidade_id"
                  control={form.control}
                  render={({ field }) => (
                    <Autocomplete
                      fetchOptions={async (q) => {
                        const results = await searchEntidades(q);
                        await queryClient.invalidateQueries({ queryKey: ["entidades"] });
                        return results;
                      }}
                      options={entidades.map((e: any) => ({ label: e.nome_razao_social, value: e.id }))}
                      value={field.value}
                      onChange={(val) => {
                        field.onChange(val);
                      }}
                      placeholder="Busque ou digite a entidade..."
                      emptyMessage="Nenhuma entidade encontrada. Digite para usar um novo nome."
                      allowCustom={true}
                      maxLength={400}
                    />
                  )}
                />
                {form.formState.errors.entidade_id && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.entidade_id.message}</p>}
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Assunto <span className="text-destructive">*</span></Label>
                <Controller
                  name="assunto"
                  control={form.control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      placeholder="Resumo do que se trata o processo"
                      className="h-12 rounded-xl"
                      maxLength={400}
                    />
                  )}
                />
                {form.formState.errors.assunto && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.assunto.message}</p>}
              </div>
              <div className="md:col-span-2 space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Descrição</Label>
                <Textarea {...form.register("descricao")} placeholder="Detalhes adicionais..." className="min-h-[100px] rounded-xl" maxLength={400} />
              </div>
            </div>
          )}

          {/* Step 2: Administrativo */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Secretaria/Empenho <span className="text-destructive">*</span></Label>
                <Controller
                  name="secretaria_empenho"
                  control={form.control}
                  render={({ field }) => (
                    <Autocomplete
                      fetchOptions={(q) => searchUniqueValues("processos", "secretaria_empenho", q)}
                      options={(configs?.secretarias || [
                        "FEMBOM", "FUNDEB", "FUNDO DE PREVIDENCIA DE TRINDADE", 
                        "FUNDO MUNIC DOS DIREITOS DA CRIANCA E ADOLESCENTE",
                        "FUNDO MUNICIPAL DE ASSISTENCIA SOCIAL",
                        "FUNDO MUNICIPAL DE CULTURA DE TRINDADE - FMCT",
                        "FUNDO MUNICIPAL DE EDUCAÇÃO - FME",
                        "FUNDO MUNICIPAL DE SAUDE",
                        "PODER EXECUTIVO",
                        "PROCON"
                      ]).map(s => ({ label: s, value: s }))}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Busque ou digite a secretaria..."
                      allowCustom={true}
                      maxLength={400}
                    />
                  )}
                />
                {form.formState.errors.secretaria_empenho && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.secretaria_empenho.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Data de Empenho <span className="text-destructive">*</span></Label>
                <Input {...form.register("data_empenho")} type="date" className="h-12 rounded-xl" />
                {form.formState.errors.data_empenho && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.data_empenho.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Número do Empenho</Label>
                <Controller
                  control={form.control}
                  name="numero_empenho"
                  render={({ field }) => {
                    const values: string[] = Array.isArray(field.value) && field.value.length > 0 ? field.value : [""];
                    const update = (next: string[]) => field.onChange(next);
                    return (
                      <div className="space-y-2">
                        {values.map((val, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <Input
                                value={val ?? ""}
                                onChange={(e) => {
                                  const next = [...values];
                                  next[index] = e.target.value;
                                  update(next);
                                }}
                                placeholder="Ex: 1234/2024"
                                className="h-12 rounded-xl pr-10"
                              />
                              {values.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => update(values.filter((_, i) => i !== index))}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-destructive transition-colors"
                                  title="Remover empenho"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                            {index === values.length - 1 && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => update([...values, ""])}
                                className="h-12 w-12 shrink-0 rounded-xl flex items-center justify-center border-dashed border-2 hover:border-primary hover:text-primary transition-all"
                                title="Adicionar mais um empenho"
                              >
                                <Plus className="w-5 h-5" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Valor Estimado</Label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-muted-foreground">R$</span>
                  <Controller
                    name="valor_estimado"
                    control={form.control}
                    render={({ field }) => (
                      <MaskedInput 
                        mask="currency" 
                        {...field}
                        value={field.value || ""}
                        className="h-12 pl-11 rounded-xl" 
                        placeholder="0,00" 
                        maxLength={20}
                      />
                    )}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Status Inicial</Label>
                <Select defaultValue="cadastrado" onValueChange={(v) => form.setValue("status", v)}>
                  <SelectTrigger className="h-12 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="cadastrado">Cadastrado</SelectItem>
                    <SelectItem value="tramitacao">Tramitação</SelectItem>
                    <SelectItem value="arquivado">Arquivado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 3: Localização */}
          {currentStep === 3 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Estrutura Física <span className="text-destructive">*</span></Label>
                <Controller
                  name="setor_arquivo"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      onValueChange={(val) => {
                        field.onChange(val);
                        // Puxa automaticamente o responsável vinculado à estrutura física
                        const resp = configs?.setores_responsaveis?.[val];
                        if (resp !== undefined) form.setValue("responsavel", resp);
                      }}
                      value={field.value || ""}
                    >
                      <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue placeholder="Selecione o setor..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {(configs?.setores_arquivo || []).map(s => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.setor_arquivo && <p className="text-[10px] font-bold text-destructive uppercase">{form.formState.errors.setor_arquivo.message}</p>}
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Responsável</Label>
                <Input {...form.register("responsavel")} readOnly className="h-12 rounded-xl bg-muted/50" maxLength={400} />
                <p className="text-[10px] text-muted-foreground italic">Vinculado automaticamente ao responsável da estrutura física selecionada.</p>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Sala/Galpão</Label>
                <Input {...form.register("sala_galpao")} className="h-12 rounded-xl" maxLength={400} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Fileira</Label>
                <Input {...form.register("fileira")} className="h-12 rounded-xl" maxLength={400} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Estante</Label>
                <Input {...form.register("estante")} className="h-12 rounded-xl" maxLength={400} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Prateleira</Label>
                <Input {...form.register("prateleira")} className="h-12 rounded-xl" maxLength={400} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Caixa</Label>
                <Input {...form.register("caixa")} className="h-12 rounded-xl" maxLength={20} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest">Pasta/Volume</Label>
                <Input {...form.register("volume")} className="h-12 rounded-xl" maxLength={400} />
              </div>
            </div>
          )}

          {/* Step 4: Anexos */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <div 
                {...getRootProps()} 
                className={cn(
                  "border-4 border-dashed rounded-3xl p-12 flex flex-col items-center justify-center transition-all cursor-pointer",
                  isDragActive ? "bg-primary-soft border-primary" : "bg-slate-50 border-slate-100 hover:border-primary/50"
                )}
              >
                <input {...getInputProps()} />
                <div className="h-16 w-16 bg-white rounded-2xl shadow-soft flex items-center justify-center mb-4">
                  <Upload className="h-8 w-8 text-primary" />
                </div>
                <p className="text-sm font-bold text-foreground uppercase tracking-widest">Clique ou arraste arquivos</p>
                <p className="text-xs text-muted-foreground mt-2">PDF, JPG, PNG ou DOC (Máx. 50MB)</p>
              </div>

              {files.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                  {files.map((file, i) => (
                    <div key={i} className="bg-white border border-border p-4 rounded-2xl flex items-center justify-between group shadow-sm">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <FileText className="h-8 w-8 text-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{file.name}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive">
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 5: Revisão */}
          {currentStep === 5 && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary border-b border-primary-soft pb-2">Resumo Principal</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Número/Ano</p>
                      <p className="text-sm font-black">{form.getValues("numero_processo")}/{form.getValues("ano")}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Tipo</p>
                      <p className="text-sm font-black">{form.getValues("tipo_processo")}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Assunto</p>
                      <p className="text-sm font-bold text-slate-600">{form.getValues("assunto")}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Mês do Empenho</p>
                      <p className="text-sm font-black capitalize">
                        {(() => {
                          const d = form.getValues("data_empenho");
                          if (!d) return "---";
                          const [y, m] = d.split("-");
                          const date = new Date(Number(y), Number(m) - 1, 1);
                          return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
                        })()}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary border-b border-primary-soft pb-2">Localização</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Estrutura Física</p>
                      <p className="text-sm font-black">{form.getValues("setor_arquivo") || "---"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Responsável</p>
                      <p className="text-sm font-black">{form.getValues("responsavel") || "---"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Sala</p>
                      <p className="text-sm font-black">{form.getValues("sala_galpao") || "---"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase">Caixa</p>
                      <p className="text-sm font-black">{form.getValues("caixa") || "---"}</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-blue-50/50 rounded-2xl p-6 border border-blue-100">
                <div className="flex items-center gap-3">
                  <Upload className="h-5 w-5 text-primary" />
                  <span className="text-xs font-bold uppercase tracking-widest text-primary">{files.length} arquivos prontos para upload</span>
                </div>
              </div>
              {isEditMode && (
                <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-amber-700 mb-2 block">Justificativa da Alteração <span className="text-destructive">*</span></Label>
                  <Textarea
                    placeholder="Descreva o motivo desta edição..."
                    value={justificativa}
                    onChange={(e) => setJustificativa(e.target.value)}
                    className="bg-white border-amber-200 focus-visible:ring-amber-500 rounded-xl font-medium"
                  />
                </div>
              )}
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-12 pt-8 border-t border-slate-50">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={prevStep} 
              disabled={currentStep === 1 || isSubmitting}
              className="rounded-xl font-bold uppercase tracking-widest text-xs gap-2"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            
            {currentStep < STEPS.length ? (
              <Button 
                type="button" 
                onClick={nextStep}
                className="rounded-xl font-black uppercase tracking-widest text-xs gap-2 shadow-soft hover:shadow-premium"
              >
                Próximo
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button 
                type="submit" 
                disabled={isSubmitting}
                className="rounded-xl font-black uppercase tracking-widest text-xs gap-2 bg-success hover:bg-success/90 shadow-soft"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {isEditMode ? "Salvar Alterações" : "Confirmar e Salvar"}
              </Button>
            )}
          </div>
        </form>
      </div>

      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="sm:max-w-[480px] rounded-[32px] p-8 border-none shadow-premium animate-in zoom-in-95 duration-300">
          <DialogHeader className="flex flex-col items-center text-center space-y-4">
            <div className="h-20 w-20 bg-success-soft rounded-3xl flex items-center justify-center animate-bounce">
              <Check className="h-10 w-10 text-success" />
            </div>
            <div className="space-y-2">
              <DialogTitle className="text-2xl font-black uppercase tracking-tight text-foreground">
                Sucesso!
              </DialogTitle>
              <DialogDescription className="text-muted-foreground font-medium">
                O processo foi registrado corretamente no sistema. O que você deseja fazer agora?
              </DialogDescription>
            </div>
          </DialogHeader>
          
          <div className="grid grid-cols-1 gap-4 mt-8">
            <Button 
              variant="outline"
              onClick={() => {
                form.reset();
                setFiles([]);
                setCurrentStep(1);
                setShowSuccessModal(false);
              }}
              className="h-14 rounded-2xl font-black uppercase tracking-widest text-xs gap-3 border-2 border-slate-100 hover:border-primary hover:text-primary transition-all group"
            >
              <RefreshCw className="h-4 w-4 group-hover:rotate-180 transition-transform duration-500" />
              Cadastrar Novo Processo
            </Button>
            
            <Button 
              onClick={() => navigate({ to: "/processos" })}
              className="h-14 rounded-2xl font-black uppercase tracking-widest text-xs gap-3 shadow-soft hover:shadow-premium bg-primary text-white"
            >
              <Home className="h-4 w-4" />
              Voltar para a Lista
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
