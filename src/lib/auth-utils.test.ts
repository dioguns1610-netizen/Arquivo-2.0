import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- Mock the supabase client used by auth-utils ----
const { insertMock, maybeSingleMock, getSessionMock } = vi.hoisted(() => ({
  insertMock: vi.fn().mockResolvedValue({ error: null }),
  maybeSingleMock: vi.fn().mockResolvedValue({
    data: { full_name: "Jane Doe", role: "admin", setor: "TI", secretaria: "Admin" },
  }),
  getSessionMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = vi.fn((table: string) => {
    if (table === "audit_logs") {
      return { insert: insertMock };
    }
    // profiles select chain
    return {
      select: () => ({
        eq: () => ({ maybeSingle: maybeSingleMock }),
      }),
    };
  });
  return {
    supabase: {
      auth: { getSession: getSessionMock },
      from,
    },
  };
});

import { getPermissions, logAction, type UserRole } from "@/lib/auth-utils";

describe("getPermissions", () => {
  it("grants everything to master", () => {
    const p = getPermissions("master");
    expect(p.canManageUsers).toBe(true);
    expect(p.canViewAudit).toBe(true);
    expect(p.canManageSettings).toBe(true);
    expect(p.canCreateProcess).toBe(true);
  });

  it("admin can manage users, settings and processes", () => {
    const p = getPermissions("admin");
    expect(p.canManageUsers).toBe(true);
    expect(p.canManageSettings).toBe(true);
    expect(p.canCreateProcess).toBe(true);
    expect(p.canViewAudit).toBe(true);
  });

  it("arquivista can create processes and movements but not manage users", () => {
    const p = getPermissions("arquivista");
    expect(p.canCreateProcess).toBe(true);
    expect(p.canManageMovements).toBe(true);
    expect(p.canManageUsers).toBe(false);
    expect(p.canViewAudit).toBe(false);
  });

  it("auditor can view audit but cannot create processes", () => {
    const p = getPermissions("auditor");
    expect(p.canViewAudit).toBe(true);
    expect(p.canCreateProcess).toBe(false);
    expect(p.canManageUsers).toBe(false);
  });

  it("consulta is read-only for sensitive actions", () => {
    const p = getPermissions("consulta");
    expect(p.canCreateProcess).toBe(false);
    expect(p.canManageMovements).toBe(false);
    expect(p.canManageUsers).toBe(false);
    expect(p.canViewAudit).toBe(false);
  });

  it("handles undefined role gracefully", () => {
    const p = getPermissions(undefined as unknown as UserRole);
    expect(p.canViewDashboard).toBe(true);
    expect(p.canManageUsers).toBe(false);
  });
});

describe("logAction (auditoria)", () => {
  beforeEach(() => {
    getSessionMock.mockResolvedValue({
      data: { session: { user: { id: "user-1", email: "jane@gov.br" } } },
      error: null,
    });
  });

  it("inserts an audit record with serialized values and profile data", async () => {
    await logAction({
      action: "UPDATE",
      tabela: "processos",
      registro_id: "proc-1",
      valor_anterior: { status: "cadastrado" },
      valor_novo: { status: "tramitacao" },
    });

    expect(insertMock).toHaveBeenCalledTimes(1);
    const payload = insertMock.mock.calls[0][0];
    expect(payload.action).toBe("UPDATE");
    expect(payload.tabela).toBe("processos");
    expect(payload.user_id).toBe("user-1");
    expect(payload.user_name).toBe("Jane Doe");
    expect(payload.valor_anterior).toBe(JSON.stringify({ status: "cadastrado" }));
    expect(payload.valor_novo).toBe(JSON.stringify({ status: "tramitacao" }));
  });

  it("does nothing when there is no active session", async () => {
    getSessionMock.mockResolvedValue({ data: { session: null }, error: null });
    await logAction({ action: "LOGIN" });
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("swallows session errors without throwing", async () => {
    getSessionMock.mockResolvedValue({ data: { session: null }, error: new Error("boom") });
    await expect(logAction({ action: "LOGIN" })).resolves.toBeUndefined();
    expect(insertMock).not.toHaveBeenCalled();
  });
});
