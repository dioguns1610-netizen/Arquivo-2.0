import { useState } from "react";

import { useDigitalizacaoPendentes } from "@/hooks/use-digitalizacao";
import { supabase } from "@/integrations/supabase/client";
import { logAction } from "@/lib/auth-utils";
import { toast } from "sonner";
import { 
  ScanLine, 
  Search, 
  Upload, 
  FileText, 
  CheckCircle2, 
  Loader2,
  X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useDropzone } from "react-dropzone";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export default function DigitalizacaoPage() {

  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();
  const { data: pendentes, isLoading } = useDigitalizacaoPendentes(searchTerm);
  
  const [selectedProcess, setSelectedProcess] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = (acceptedFiles: File[]) => {
    const validFiles = acceptedFiles.filter(file => {
      if (file.size > 50 * 1024 * 1024) {
        toast.warning(`Arquivo ${file.name} ignorado por exceder 50MB`);
        return false;
      }
      return true;
    });
    setFiles(prev => [...prev, ...validFiles]);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    }
  });

  const handleOpenModal = (process: any) => {
    setSelectedProcess(process);
    setIsModalOpen(true);
    setFiles([]);
    setUploadProgress(0);
  };

  const handleUpload = async () => {
    if (!selectedProcess || files.length === 0) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Sessão expirada", { description: "Por favor, faça login novamente." });
      return;
    }

    setIsUploading(true);
    let totalUploaded = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${selectedProcess.id}/${Date.now()}-${i}.${fileExt}`;
        const filePath = fileName;

        const { error: uploadError } = await supabase.storage
          .from("documentos")
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from("documentos").getPublicUrl(filePath);

        const { data: { session } } = await supabase.auth.getSession();
        const authUser = session;
        const { error: insertError } = await supabase.from("documentos").insert({
          processo_id: selectedProcess.id,
          nome: file.name,
          url: urlData.publicUrl,
          tamanho_bytes: file.size,
          mime_type: file.type,
          uploaded_by: authUser?.user?.id ?? null
        });
        if (insertError) throw insertError;

        totalUploaded++;
        setUploadProgress(Math.round((totalUploaded / files.length) * 100));
      }

      await logAction({
        action: "DIGITALIZAR",
        tabela: "processos",
        registro_id: selectedProcess.id,
        metadata: { files_count: files.length }
      });

      toast.success("Digitalização concluída", {
        description: `${files.length} documento(s) anexado(s) ao processo ${selectedProcess.numero_processo}/${selectedProcess.ano}.`,
        icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />
      });

      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["digitalizacao-pendentes"] });
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-2">
            Digitalização
            <Badge variant="secondary" className="ml-2 font-black text-primary">
              {pendentes?.length || 0}
            </Badge>
          </h1>
          <p className="text-muted-foreground font-medium text-sm">Processos aguardando captura e upload de documentos</p>
        </div>
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-gold border-2 border-gold/60 space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por número, ano ou assunto..." 
              className="pl-11 h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <ScrollArea className="h-full max-h-[600px] w-full rounded-2xl border border-slate-100">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">ID Arquivo</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Número/Ano</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground hidden sm:table-cell">Assunto</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Status</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={5} className="px-6 py-4"><Skeleton className="h-8 w-full" /></td></tr>
                ))
              ) : pendentes && pendentes.length > 0 ? (
                pendentes.map((process: any) => (
                  <tr key={process.id} className="hover:bg-primary-soft/30 transition-colors group">
                    <td className="px-6 py-4">
                      <span className="text-xs font-black text-slate-400">#{process.id_arquivo || "---"}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-black text-foreground">{process.numero_processo}/{process.ano}</span>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">{process.tipo_processo}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 hidden sm:table-cell">
                      <p className="text-xs font-bold text-slate-600 line-clamp-1 max-w-[200px]">{process.assunto || "Sem assunto"}</p>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest text-primary border-primary/20">
                        {process.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center">
                        <Button 
                          size="sm" 
                          onClick={() => handleOpenModal(process)}
                          className="rounded-lg shadow-soft gap-2 text-[10px] font-black uppercase tracking-widest"
                        >
                          <ScanLine className="w-4 h-4" /> Digitalizar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm font-medium text-muted-foreground italic">
                    Nenhum processo pendente de digitalização.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollArea>
      </div>


      {/* Modal Digitalização */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl rounded-[32px] p-0 overflow-hidden border-none shadow-2xl">
          <DialogHeader className="p-8 bg-slate-50 border-b border-slate-100">
            <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center">
                <ScanLine className="w-5 h-5" />
              </div>
              Digitalizar Processo {selectedProcess?.numero_processo}/{selectedProcess?.ano}
            </DialogTitle>
            <DialogDescription className="font-medium">
              Selecione ou arraste os arquivos digitalizados para anexar ao processo.
            </DialogDescription>
          </DialogHeader>

          <div className="p-8 space-y-6">
            {!isUploading ? (
              <>
                <div 
                  {...getRootProps()} 
                  className={cn(
                    "border-4 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center transition-all cursor-pointer",
                    isDragActive ? "bg-primary-soft border-primary" : "bg-slate-50 border-slate-100 hover:border-primary/50"
                  )}
                >
                  <input {...getInputProps()} />
                  <div className="h-16 w-16 bg-white rounded-2xl shadow-soft flex items-center justify-center mb-4">
                    <Upload className="h-8 w-8 text-primary" />
                  </div>
                  <p className="text-sm font-black text-foreground uppercase tracking-widest">Clique ou arraste arquivos</p>
                  <p className="text-[10px] font-bold text-muted-foreground mt-2 uppercase">PDF, JPG, PNG (Máx. 50MB)</p>
                </div>

                {files.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-48 overflow-y-auto pr-2">
                    {files.map((file, i) => (
                      <div key={i} className="bg-white border border-slate-100 p-3 rounded-xl flex items-center justify-between group shadow-sm">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <FileText className="h-6 w-6 text-primary shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-foreground truncate">{file.name}</p>
                            <p className="text-[9px] font-bold text-muted-foreground uppercase">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => removeFile(i)} className="h-7 w-7 text-muted-foreground hover:text-destructive">
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-6 py-10 flex flex-col items-center text-center">
                <Loader2 className="w-12 h-12 text-primary animate-spin" />
                <div className="w-full max-w-sm space-y-2">
                  <div className="flex justify-between text-xs font-black uppercase tracking-widest text-muted-foreground">
                    <span>Enviando arquivos...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-3 rounded-full" />
                </div>
                <p className="text-sm font-medium text-slate-500">Aguarde a conclusão do processamento.</p>
              </div>
            )}
          </div>

          <DialogFooter className="p-8 border-t border-slate-100 flex gap-3">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)} disabled={isUploading}>
              Cancelar
            </Button>
            <Button 
              onClick={handleUpload} 
              disabled={files.length === 0 || isUploading}
              className="px-8 shadow-soft"
            >
              {isUploading ? "Enviando..." : "Confirmar Digitalização"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
