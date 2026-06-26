import { describe, it, expect } from "vitest";
import {
  step1Schema,
  step2Schema,
  processoSchema,
} from "@/lib/validations/processo";

const validStep1 = {
  numero_processo: "001",
  ano: "2024",
  tipo_processo: "administrativo",
  assunto: "Assunto de teste válido",
  entidade_id: "ent-1",
};

const validStep2 = {
  secretaria_empenho: "Educacao",
  setor_arquivo: "Arquivo Central",
  numero_empenho: ["123"],
  data_empenho: "2024-01-10",
  status: "cadastrado",
};

describe("processo step1Schema", () => {
  it("accepts a valid step 1 payload", () => {
    expect(step1Schema.safeParse(validStep1).success).toBe(true);
  });

  it("rejects empty numero_processo", () => {
    const res = step1Schema.safeParse({ ...validStep1, numero_processo: "" });
    expect(res.success).toBe(false);
  });

  it("rejects ano that is not 4 digits", () => {
    expect(step1Schema.safeParse({ ...validStep1, ano: "24" }).success).toBe(false);
  });

  it("rejects ano too far in the future", () => {
    const future = String(new Date().getFullYear() + 5);
    expect(step1Schema.safeParse({ ...validStep1, ano: future }).success).toBe(false);
  });

  it("accepts next year as ano", () => {
    const nextYear = String(new Date().getFullYear() + 1);
    expect(step1Schema.safeParse({ ...validStep1, ano: nextYear }).success).toBe(true);
  });

  it("rejects assunto shorter than 5 characters", () => {
    expect(step1Schema.safeParse({ ...validStep1, assunto: "abc" }).success).toBe(false);
  });

  it("requires entidade_id", () => {
    const { entidade_id, ...rest } = validStep1;
    expect(step1Schema.safeParse({ ...rest, entidade_id: "" }).success).toBe(false);
  });
});

describe("processo step2Schema", () => {
  it("accepts a valid step 2 payload", () => {
    expect(step2Schema.safeParse(validStep2).success).toBe(true);
  });

  it("requires secretaria_empenho", () => {
    expect(step2Schema.safeParse({ ...validStep2, secretaria_empenho: "" }).success).toBe(false);
  });

  it("requires data_empenho", () => {
    expect(step2Schema.safeParse({ ...validStep2, data_empenho: "" }).success).toBe(false);
  });
});

describe("processoSchema (full)", () => {
  it("accepts a combined valid payload", () => {
    const res = processoSchema.safeParse({ ...validStep1, ...validStep2 });
    expect(res.success).toBe(true);
  });

  it("fails when a required field from any step is missing", () => {
    const res = processoSchema.safeParse({ ...validStep1, ...validStep2, status: "" });
    expect(res.success).toBe(false);
  });
});
