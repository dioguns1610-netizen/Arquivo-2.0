import { useState, useCallback } from "react";
import { useDropzone, type DropzoneOptions } from "react-dropzone";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export interface UploadedDocument {
  id: string;
  nome: string;
  tipo_arquivo: string;
  tamanho_bytes: number;
  storage_path: string;
  url: string;
}

export interface UseDocumentUploadOptions {
  processoId: string;
  onSuccess?: (docs: UploadedDocument[]) => void;
  maxFiles?: number;
}

function validateFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return `Tipo não permitido: ${file.type}. Use PDF, JPG ou PNG.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `Arquivo "${file.name}" (${(file.size / 1024 / 1024).toFixed(1)}MB) excede o limite de 50MB.`;
  }
  return null;
}

export function useDocumentUpload({
  processoId,
  onSuccess,
  maxFiles = 10,
}: UseDocumentUploadOptions) {
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const validFiles: File[] = [];
      const newErrors: string[] = [];

      for (const file of acceptedFiles) {
        const err = validateFile(file);
        if (err) {
          newErrors.push(err);
        } else {
          validFiles.push(file);
        }
      }

      if (newErrors.length > 0) {
        setErrors(newErrors);
      }

      setFiles((prev) => [...prev, ...validFiles].slice(0, maxFiles));
    },
    [maxFiles],
  );

  const dropzoneOptions: DropzoneOptions = {
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
    },
    maxSize: MAX_FILE_SIZE,
    maxFiles,
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone(dropzoneOptions);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setErrors([]);
  }, []);

  const clearFiles = useCallback(() => {
    setFiles([]);
    setErrors([]);
    setProgress(0);
  }, []);

  const handleUpload = useCallback(async (): Promise<UploadedDocument[]> => {
    if (files.length === 0 || !processoId) return [];

    setIsUploading(true);
    setProgress(0);

    const uploaded: UploadedDocument[] = [];
    const uploadErrors: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = file.name.split(".").pop();
      const storagePath = `processos/${processoId}/${Date.now()}_${file.name}`;

      try {
        const { error: storageErr } = await supabase.storage
          .from("documentos")
          .upload(storagePath, file, { contentType: file.type, upsert: false });

        if (storageErr) throw storageErr;

        const { data: urlData } = supabase.storage
          .from("documentos")
          .getPublicUrl(storagePath);

        const { data: doc, error: dbErr } = await supabase
          .from("documentos")
          .insert({
            processo_id: processoId,
            nome: file.name,
            tipo_arquivo: file.type,
            tamanho_bytes: file.size,
            storage_path: storagePath,
            url: urlData.publicUrl,
          })
          .select()
          .single();

        if (dbErr) throw dbErr;

        uploaded.push(doc as UploadedDocument);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        uploadErrors.push(`Erro ao enviar "${file.name}": ${msg}`);
      }

      setProgress(Math.round(((i + 1) / files.length) * 100));
    }

    setIsUploading(false);

    if (uploadErrors.length > 0) {
      setErrors(uploadErrors);
      uploadErrors.forEach((e) => toast.error(e));
    }

    if (uploaded.length > 0) {
      toast.success(
        `${uploaded.length} arquivo${uploaded.length > 1 ? "s" : ""} enviado${uploaded.length > 1 ? "s" : ""} com sucesso.`,
      );
      clearFiles();
      onSuccess?.(uploaded);
    }

    return uploaded;
  }, [files, processoId, clearFiles, onSuccess]);

  return {
    files,
    isUploading,
    progress,
    errors,
    isDragActive,
    dropzoneProps: { getRootProps, getInputProps },
    handleUpload,
    removeFile,
    clearFiles,
  };
}
