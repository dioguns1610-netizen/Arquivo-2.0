import { z } from "zod";

export const step1Schema = z.object({
  numero_processo: z.string().min(1, "O campo Número do Processo deve ser preenchido!"),
  ano: z.string().regex(/^\d{4}$/, "O campo Ano deve conter 4 dígitos!").refine(val => parseInt(val) >= 1900 && parseInt(val) <= new Date().getFullYear() + 2, "Ano inválido (máximo permitido: próximo ano)"),
  id_arquivo: z.string().optional().nullable(),
  tipo_processo: z.string().min(1, "O campo Tipo de Processo deve ser selecionado!"),
  assunto: z.string().min(5, "O campo Assunto deve ter pelo menos 5 caracteres!"),
  descricao: z.string().optional().nullable(),
  entidade_id: z.string().min(1, "O campo Entidade deve ser preenchido!"),
  valor_estimado: z.string().optional().nullable(),
});

export const step2Schema = z.object({
  secretaria_empenho: z.string().min(1, "O campo Secretaria/Empenho deve ser selecionado!"),
  setor_arquivo: z.string().min(1, "O campo Setor do Arquivo deve ser preenchido!"),
  responsavel: z.string().optional().nullable(),
  numero_contrato: z.string().optional().nullable(),
  numero_empenho: z.array(z.string()),
  data_empenho: z.string().min(1, "O campo Data de Empenho deve ser preenchido!"),
  data_contrato: z.string().optional().nullable(),
  status: z.string().min(1, "O campo Status deve ser selecionado!"),
});

export const step3Schema = z.object({
  unidade_id: z.string().optional().nullable(),
  sala_galpao: z.string().optional().nullable(),
  fileira: z.string().optional().nullable(),
  estante: z.string().optional().nullable(),
  prateleira: z.string().optional().nullable(),
  caixa: z.string().optional().nullable(),
  pasta: z.string().optional().nullable(),
  volume: z.string().optional().nullable(),
});

export const processoSchema = z.object({
  ...step1Schema.shape,
  ...step2Schema.shape,
  ...step3Schema.shape,
});

export type ProcessoFormData = z.infer<typeof processoSchema>;
