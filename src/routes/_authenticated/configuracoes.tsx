import { useState, useRef, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useBranding } from "@/hooks/use-branding";
import { useConfiguracoesDinamicas } from "@/hooks/use-configuracoes-dinamicas";
import { supabase } from "@/integrations/supabase/client";
import { logAction } from "@/lib/auth-utils";
import { toast } from "sonner";
import { 
  Palette, 
  Database, 
  FileSpreadsheet
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import * as XLSX from "xlsx";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { SettingsService } from "@/services/settingsService";
import { BrandingTab } from "@/components/configuracoes/BrandingTab";
import { AvatarCropModal } from "@/components/AvatarCropModal";
import { ConfigListsTab } from "@/components/configuracoes/ConfigListsTab";
import { ImportTab } from "@/components/configuracoes/ImportTab";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: ConfiguracoesPage,
});

const IMPORT_PAGE_SIZE = 1000;

const fetchAllProcessosForImport = async () => {
  const rows: Array<{ numero_processo: string | null; ano: number | null; id_arquivo: string | null }> = [];

  for (let from = 0; ; from += IMPORT_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("processos")
      .select("numero_processo, ano, id_arquivo")
      .range(from, from + IMPORT_PAGE_SIZE - 1);

    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < IMPORT_PAGE_SIZE) break;
  }

  return rows;
};

const fetchAllEntidadesForImport = async () => {
  const rows: Array<{ id: string; nome_razao_social: string | null }> = [];

  for (let from = 0; ; from += IMPORT_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("entidades")
      .select("id, nome_razao_social")
      .range(from, from + IMPORT_PAGE_SIZE - 1);

    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < IMPORT_PAGE_SIZE) break;
  }

  return rows;
};

function ConfiguracoesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: branding, isLoading: loadingBranding } = useBranding();
  const { data: configs, isLoading: loadingConfigs } = useConfiguracoesDinamicas();
  const { data: unidades } = useQuery({
    queryKey: ["unidades-arquivo"],
    queryFn: async () => {
      const { data, error } = await supabase.from("unidades_arquivo").select("*").order("nome");
      if (error) throw error;
      return data;
    }
  });

  const [selectedUnidadeId, setSelectedUnidadeId] = useState<string | null>(null);

  // Sync default unit when unidades load
  useEffect(() => {
    if (unidades && unidades.length > 0 && !selectedUnidadeId) {
      const geral = unidades.find((u: any) => u.nome.toUpperCase() === "ARQUIVO GERAL");
      if (geral) setSelectedUnidadeId(geral.id);
      else setSelectedUnidadeId(unidades[0].id);
    }
  }, [unidades]);

  // Tab 1 States
  const [brandingForm, setBrandingForm] = useState({
    org_name: "",
    subtitle: "",
    system_name: "",
    logo_url: ""
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoCropFile, setLogoCropFile] = useState<File | null>(null);

  // Sync form with data
  useEffect(() => {
    if (branding) {
      setBrandingForm({
        org_name: branding.org_name || "",
        subtitle: branding.subtitle || "",
        system_name: branding.system_name || "",
        logo_url: branding.logo_url || ""
      });
    }
  }, [branding]);

  // Tab 2 States
  const [localConfigs, setLocalConfigs] = useState({
    secretarias: [] as string[],
    tipos_processo: [] as string[],
    setores_arquivo: [] as string[],
    status_personalizados: [] as string[]
  });
  // Mapa { [estrutura física]: responsável } — vincula o servidor responsável à estrutura
  const [setoresResponsaveis, setSetoresResponsaveis] = useState<Record<string, string>>({});

  useEffect(() => {
    if (configs) {
      setLocalConfigs({
        secretarias: configs.secretarias || [],
        tipos_processo: configs.tipos_processo || [],
        setores_arquivo: configs.setores_arquivo || [],
        status_personalizados: configs.status_personalizados || []
      });
      setSetoresResponsaveis(configs.setores_responsaveis || {});
    }
  }, [configs]);

  // Tab 3 States
  const [importData, setImportData] = useState<any[]>([]);
  const [importMode, setImportMode] = useState<"standard" | "legacy_2010">("standard");
  const [validationReport, setValidationReport] = useState({
    valid: 0,
    duplicates: 0,
    invalid: 0
  });
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Actions Tab 1
  const handleSaveBranding = async () => {
    try {
      await SettingsService.updateBranding(brandingForm);
      await logAction({
        action: "UPDATE_BRANDING",
        tabela: "app_settings",
        valor_novo: brandingForm
      });
      queryClient.invalidateQueries({ queryKey: ["branding"] });
      toast.success("Identidade visual salva com sucesso!");
      // Redireciona para o Dashboard após salvar
      navigate({ to: "/" });
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB");
      return;
    }
    // Abre o modal para o usuário ajustar a escala antes do upload
    setLogoCropFile(file);
  };

  const handleLogoCropConfirm = async (blob: Blob) => {
    try {
      setUploadingLogo(true);

      const fileName = `logo-${Date.now()}.jpg`;
      const filePath = `logos/${fileName}`;

      // Tenta remover o arquivo antigo se existir (opcional, mas bom para limpeza)
      if (brandingForm.logo_url) {
        try {
          const oldPath = brandingForm.logo_url.split('/').pop();
          if (oldPath) await supabase.storage.from("branding").remove([`logos/${oldPath}`]);
        } catch (e) {
          console.error("Erro ao remover logo antigo:", e);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from("branding")
        .upload(filePath, blob, { cacheControl: '3600', upsert: true, contentType: "image/jpeg" });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("branding")
        .getPublicUrl(filePath);

      const updatedForm = { ...brandingForm, logo_url: publicUrl };
      setBrandingForm(updatedForm);

      // Salva automaticamente após o upload para garantir persistência
      await SettingsService.updateBranding(updatedForm);
      queryClient.invalidateQueries({ queryKey: ["branding"] });
      toast.success("Logotipo carregado com sucesso!");
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setUploadingLogo(false);
      setLogoCropFile(null);
    }
  };


  // Actions Tab 2
  const addItem = (key: keyof typeof localConfigs, value: string) => {
    if (localConfigs[key].includes(value)) {
      toast.error("Item já existe na lista.");
      return;
    }
    setLocalConfigs(prev => ({
      ...prev,
      [key]: [...prev[key], value]
    }));
  };

  const removeItem = (key: keyof typeof localConfigs, index: number) => {
    setLocalConfigs(prev => {
      const removed = prev[key][index];
      // Limpa o responsável vinculado quando uma estrutura física é removida
      if (key === "setores_arquivo" && removed) {
        setSetoresResponsaveis(r => {
          const next = { ...r };
          delete next[removed];
          return next;
        });
      }
      return { ...prev, [key]: prev[key].filter((_, i) => i !== index) };
    });
  };

  // Vincula/atualiza o servidor responsável por uma estrutura física
  const setResponsavel = (setor: string, responsavel: string) => {
    setSetoresResponsaveis(prev => ({ ...prev, [setor]: responsavel }));
  };

  const handleSaveConfigs = async () => {
    try {
      const promises = Object.entries(localConfigs).map(([key, value]) => 
        SettingsService.updateConfig(key, value as string[])
      );
      promises.push(SettingsService.updateConfig("setores_responsaveis", setoresResponsaveis as any));
      await Promise.all(promises);

      await logAction({
        action: "UPDATE_DYNAMIC_CONFIGS",
        tabela: "app_settings",
        metadata: { localConfigs, setoresResponsaveis }
      });

      queryClient.invalidateQueries({ queryKey: ["configuracoes-dinamicas"] });
      toast.success("Configurações dinâmicas salvas!");
      // Redireciona para o Dashboard após salvar
      navigate({ to: "/" });
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    }
  };

  // Actions Tab 3
  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    console.log("Arquivo selecionado:", file.name, file.size, file.type);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        if (!data) throw new Error("Não foi possível ler o conteúdo do arquivo.");

        console.log("Iniciando leitura do Excel...");
        const wb = XLSX.read(data, { type: 'array', cellDates: true });
        
        // Auto-detecta a aba "cadastro" (planilhas legado 2010) ou usa a primeira
        const wsname = wb.SheetNames.find(n => n.toLowerCase() === 'cadastro') || wb.SheetNames[0];
        console.log("Aba selecionada:", wsname);
        
        const ws = wb.Sheets[wsname];
        const rawData: any[] = XLSX.utils.sheet_to_json(ws, { defval: null });
        console.log("Linhas lidas:", rawData.length);

        if (rawData.length === 0) {
          toast.error("A planilha parece estar vazia.");
          return;
        }

        // Auto-detecção do formato Legado 2010 a partir das colunas
        const sampleKeys = Object.keys(rawData[0]);
        const looksLegacy = sampleKeys.includes('ID') &&
          sampleKeys.some(k => k.includes('RAZÃO SOCIAL')) &&
          sampleKeys.some(k => k.includes('PROCESSO'));

        let effectiveMode: "standard" | "legacy_2010" = importMode;
        if (looksLegacy && importMode !== 'legacy_2010') {
          effectiveMode = 'legacy_2010';
          setImportMode('legacy_2010');
          toast.info("Planilha Legado 2010 detectada — modo alterado automaticamente.");
        } else if (!looksLegacy && importMode === 'legacy_2010') {
          effectiveMode = 'standard';
          setImportMode('standard');
          toast.info("Planilha no formato padrão detectada — modo alterado automaticamente.");
        }

        console.log("Modo de importação efetivo:", effectiveMode);

        let valid = 0, duplicates = 0, invalid = 0;
        
        // Para o modo legado, vamos pré-processar as entidades também
        const existingProcessos = await fetchAllProcessosForImport();

        const existingKeys = new Set(existingProcessos.map(p => `${p.numero_processo}-${p.ano}`));


        const allEntidades = await fetchAllEntidadesForImport();
        
        const entidadeMap = new Map(allEntidades.map(e => [e.nome_razao_social?.toUpperCase().trim(), e.id]));
        const batchKeys = new Set<string>();
        const batchLegacyIds = new Set<string>();

        const validatedData = rawData.map((row: any) => {
          let processedRow: any = { ...row };

          if (effectiveMode === "legacy_2010") {
            const idExcel = row['ID'];
            const razaoSocial = (row['RAZÃO SOCIAL / NOME'] || "").toString().toUpperCase().trim();
            const nProcessoRaw = (row['N° PROCESSO'] || "").toString();
            
            let num = nProcessoRaw;
            let ano = 2010;
            if (nProcessoRaw.includes('/')) {
              const parts = nProcessoRaw.split('/');
              num = parts[0];
              ano = parseInt(parts[1]) || 2010;
            }

            const legacyId = `ADM-2010-${idExcel}`;
            const processKey = `${num}-${ano}`;
            const isDuplicate = existingKeys.has(processKey) || batchKeys.has(processKey);

            if (!razaoSocial || !num) {
              invalid++;
              return { ...row, status: 'invalid', _error: 'Campos obrigatórios faltando' };
            }

            if (isDuplicate) {
              duplicates++;
              return { ...row, status: 'duplicate', numero_processo: num, ano, _error: "Já existe no sistema ou no lote" };
            }

            batchKeys.add(processKey);
            batchLegacyIds.add(legacyId);

            processedRow = {
              id_arquivo: legacyId,
              id_legado: idExcel,
              numero_processo: num,
              ano: ano,
              tipo_processo: row['CREDENCIAMENTO'] ? 'Credenciamento' : 'Administrativo',
              assunto: row['PROCESSOS'] ? 'Processo Administrativo' : 'Cadastro Geral',
              secretaria_empenho: (() => {
                const val = (row['SECRETARIA / FONT. RECURSO'] || "").toString().toUpperCase().trim();
                if (val.includes('SAUDE')) return 'FUNDO MUNICIPAL DE SAUDE';
                if (val.includes('EDUCA')) return 'FUNDO MUNICIPAL DE EDUCAÇÃO - FME';
                if (val.includes('SOCIAL') || val.includes('ASSIST')) return 'FUNDO MUNICIPAL DE ASSISTENCIA SOCIAL';
                if (val.includes('CULTURA')) return 'FUNDO MUNICIPAL DE CULTURA DE TRINDADE - FMCT';
                if (val.includes('PREVIDEN')) return 'FUNDO DE PREVIDENCIA DE TRINDADE';
                if (val.includes('CRIAN') || val.includes('ADOLESC')) return 'FUNDO MUNIC DOS DIREITOS DA CRIANCA E ADOLESCENTE';
                if (val.includes('FUNDEB')) return 'FUNDEB';
                if (val.includes('FEMBOM')) return 'FEMBOM';
                if (val.includes('PROCON')) return 'PROCON';
                return 'PODER EXECUTIVO';
              })(), 
              valor_estimado: row[' VALOR CONTRATO'] && row[' VALOR CONTRATO'] !== '-' ? parseFloat(row[' VALOR CONTRATO']) : null,
              caixa: row['CAIXA']?.toString(),
              data_empenho: (() => {
                const v = row['DATA CAD'];
                if (!v) return new Date().toISOString().split('T')[0];
                let d: Date;
                if (v instanceof Date) d = v;
                else if (typeof v === 'number') d = new Date(Math.round((v - 25569) * 86400 * 1000));
                else {
                  const s = String(v).trim();
                  // dd/mm/yyyy
                  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
                  if (m) {
                    const yr = m[3].length === 2 ? 2000 + parseInt(m[3]) : parseInt(m[3]);
                    d = new Date(yr, parseInt(m[2]) - 1, parseInt(m[1]));
                  } else {
                    d = new Date(s);
                  }
                }
                if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
                return d.toISOString().split('T')[0];
              })(),
              status: 'cadastrado',
              status_arquivo_fisico: 'no_arquivo',
              _legacy_entidade_nome: razaoSocial,
              _legacy_entidade_tipo: row['PF'] ? 'PF' : 'PJ',
              _legacy_entidade_uf: row['UF'] || 'GO',
              _legacy_entidade_cidade: row['CIDADE'] || 'TRINDADE',
              entidade_id: entidadeMap.get(razaoSocial) || null,
              fonte_recurso: (row['SECRETARIA / FONT. RECURSO'] || "").toString()
            };
          } else {
            const hasRequired = row.numero_processo && row.ano && row.assunto;
            const key = `${row.numero_processo}-${row.ano}`;
            const isDuplicate = existingKeys.has(key) || batchKeys.has(key);

            if (!hasRequired) {
              invalid++;
              let errorMsg = "Campos faltando:";
              if (!row.numero_processo) errorMsg += " Número;";
              if (!row.ano) errorMsg += " Ano;";
              if (!row.assunto) errorMsg += " Assunto;";
              return { ...row, status: 'invalid', _error: errorMsg };
            }
            if (isDuplicate) {
              duplicates++;
              return { ...row, status: 'duplicate', _error: "Já existe no sistema ou no lote" };
            }

            batchKeys.add(key);
          }

          valid++;
          return { ...processedRow, status: 'valid' };
        });

        setImportData(validatedData);
        setValidationReport({ valid, duplicates, invalid });
        console.log("Validação concluída:", { valid, duplicates, invalid });
      } catch (error: any) {
        const msg = error?.message || error?.details || "Erro inesperado";
        toast.error("Operação falhou", { description: msg });
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.onerror = (err) => {
      console.error("Erro na leitura do arquivo:", err);
      toast.error("Erro ao ler o arquivo.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { numero_processo: "123", ano: 2024, assunto: "Assunto Exemplo", secretaria_empenho: "FEMBOM", responsavel: "João Silva" }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modelo");
    XLSX.writeFile(wb, "modelo_importacao_sgam.xlsx");
  };
  const handleCancelImport = () => {
    setImportData([]);
    setValidationReport({ valid: 0, duplicates: 0, invalid: 0 });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };


  const processImport = async () => {
    const toImport = importData.filter(d => d.status === 'valid');

    if (toImport.length === 0) return;

    try {
      setIsImporting(true);
      let importedCount = toImport.length;

      if (importMode === "legacy_2010") {
        // 1. Buscar entidades existentes
        const existingEnts = await fetchAllEntidadesForImport();

        const entMap = new Map<string, string>(
          existingEnts.map(e => [e.nome_razao_social?.toUpperCase().trim() || '', e.id])
        );

        // 2. Identificar entidades novas (não existentes)
        const nomesUnicos = Array.from(new Set(toImport.map(d => d._legacy_entidade_nome)));
        const novasEntidadesPayload = nomesUnicos
          .filter(nome => !entMap.has(nome))
          .map(nome => {
            const item = toImport.find(d => d._legacy_entidade_nome === nome);
            return {
              nome_razao_social: nome,
              tipo: item._legacy_entidade_tipo,
              uf: item._legacy_entidade_uf,
              cidade: item._legacy_entidade_cidade
            };
          });

        // 3. Inserir as novas entidades
        if (novasEntidadesPayload.length > 0) {
          const { data: inseridas, error: entError } = await supabase
            .from("entidades")
            .insert(novasEntidadesPayload)
            .select("id, nome_razao_social");
          if (entError) throw entError;
          (inseridas || []).forEach(e => {
            entMap.set(e.nome_razao_social?.toUpperCase().trim() || '', e.id);
          });
        }

        // 4. Preparar processos com entidade_id resolvido
        const processosParaInserir = toImport.map(d => {
          const { status, _legacy_entidade_nome, _legacy_entidade_tipo, _legacy_entidade_uf, _legacy_entidade_cidade, entidade_id, ...rest } = d;
          return {
            ...rest,
            entidade_id: entMap.get(_legacy_entidade_nome) || entidade_id,
            unidade_id: selectedUnidadeId
          };
        });

        const processosExistentes = await fetchAllProcessosForImport();
        const chavesExistentes = new Set(processosExistentes.map(p => `${p.numero_processo}-${p.ano}`));
        const vistosNoLote = new Set<string>();
        const processosUnicos = processosParaInserir.filter(p => {
          const chave = `${p.numero_processo}-${p.ano}`;
          const repetido = chavesExistentes.has(chave) || vistosNoLote.has(chave);
          vistosNoLote.add(chave);
          return !repetido;
        });

        importedCount = processosUnicos.length;

        // 5. Inserir processos em lotes para evitar timeout/payload grande
        const BATCH = 200;
        for (let i = 0; i < processosUnicos.length; i += BATCH) {
          const chunk = processosUnicos.slice(i, i + BATCH);
          const { error } = await supabase.from("processos").insert(chunk);
          if (error) throw error;
        }

      } else {
        // Fluxo Padrão
        const cleanedData = toImport.map(d => {
          const { status, ...rest } = d;
          return { ...rest, unidade_id: selectedUnidadeId };
        });
        const { error } = await supabase.from("processos").insert(cleanedData);
        if (error) throw error;
      }

      await logAction({
        action: "BATCH_IMPORT_PROCESSES",
        tabela: "processos",
        metadata: { count: importedCount, mode: importMode }
      });

      toast.success(`${importedCount} registros importados com sucesso!`);
      setImportData([]);
      setValidationReport({ valid: 0, duplicates: 0, invalid: 0 });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error: any) {
      console.error("Erro na importação:", error);
      toast.error("Erro na importação em lote: " + (error.message || "Verifique os dados."));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-black tracking-tight text-foreground uppercase">Configurações</h2>
        <p className="text-sm text-muted-foreground">Gerencie a identidade visual, listas dinâmicas e importação de dados.</p>
      </div>

      <Tabs defaultValue="branding" className="w-full">
        <TabsList className="grid w-full grid-cols-3 md:w-[400px] shadow-soft bg-slate-100 p-1">
          <TabsTrigger value="branding" className="data-[state=active]:bg-white data-[state=active]:shadow-soft">
            <Palette className="w-4 h-4 mr-2" /> Sistema
          </TabsTrigger>
          <TabsTrigger value="dinamicas" className="data-[state=active]:bg-white data-[state=active]:shadow-soft">
            <Database className="w-4 h-4 mr-2" /> Listas
          </TabsTrigger>
          <TabsTrigger value="import" className="data-[state=active]:bg-white data-[state=active]:shadow-soft">
            <FileSpreadsheet className="w-4 h-4 mr-2" /> Importação
          </TabsTrigger>
        </TabsList>

        <TabsContent value="branding" className="mt-6 space-y-6">
          <BrandingTab 
            brandingForm={brandingForm} 
            setBrandingForm={setBrandingForm} 
            uploadingLogo={uploadingLogo} 
            onSave={handleSaveBranding} 
            onLogoUpload={handleLogoUpload} 
          />
        </TabsContent>

        <TabsContent value="dinamicas" className="mt-6 space-y-6">
          <ConfigListsTab 
            localConfigs={localConfigs} 
            setoresResponsaveis={setoresResponsaveis}
            onAdd={addItem} 
            onRemove={removeItem} 
            onSetResponsavel={setResponsavel}
            onSave={handleSaveConfigs} 
          />
        </TabsContent>

        <TabsContent value="import" className="mt-6 space-y-6">
          <ImportTab 
            importData={importData} 
            importMode={importMode}
            setImportMode={setImportMode}
            validationReport={validationReport} 
            isImporting={isImporting} 
            fileInputRef={fileInputRef} 
            onExcelImport={handleExcelImport} 
            onDownloadTemplate={handleDownloadTemplate} 
            onProcessImport={processImport} 
            onCancel={handleCancelImport}
            unidades={unidades || []}
            selectedUnidadeId={selectedUnidadeId}
            setSelectedUnidadeId={setSelectedUnidadeId}
          />
        </TabsContent>
      </Tabs>

      <AvatarCropModal
        file={logoCropFile}
        open={!!logoCropFile}
        uploading={uploadingLogo}
        title="Ajustar Logotipo"
        shape="square"
        onCancel={() => setLogoCropFile(null)}
        onConfirm={handleLogoCropConfirm}
      />
    </div>
  );
}
