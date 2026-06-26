import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { getPermissions, UserRole } from "@/lib/auth-utils";

const NEW_USER_SESSION_KEY = 'sgam_new_user';

async function pollForProfile(userId: string) {
  const backoffs = [300, 500, 700, 900, 1100]; // ~3.5s total
  for (const delay of backoffs) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (error) { console.error("Erro ao buscar perfil (polling):", error); continue; }
    if (data) return data;
  }
  return null;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      throw redirect({ to: "/login" });
    }

    // Busca perfil diretamente (sem polling para usuários existentes)
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error) {
      console.error("Erro ao buscar perfil:", error);
      throw redirect({ to: "/login" });
    }

    if (profile?.is_active === false) {
      throw redirect({ to: "/inativo" });
    }

    let resolvedProfile = profile;

    if (!profile) {
      // Só faz polling para novos usuários (marcados no fluxo de signup)
      const isNewUser = typeof window !== 'undefined' &&
        sessionStorage.getItem(NEW_USER_SESSION_KEY) === session.user.id;

      if (isNewUser) {
        resolvedProfile = await pollForProfile(session.user.id);
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem(NEW_USER_SESSION_KEY);
        }
        if (resolvedProfile?.is_active === false) {
          throw redirect({ to: "/inativo" });
        }
        if (!resolvedProfile) {
          console.error("Perfil não encontrado após polling. Trigger ainda processando ou falhou.");
          throw redirect({ to: "/login" });
        }
      } else {
        // Usuário sem perfil e não é signup — redirecionar ao login
        throw redirect({ to: "/login" });
      }
    }

    const role = (resolvedProfile?.role as UserRole) ?? "consulta";
    const permissions = getPermissions(role);
    const path = location.pathname;

    const rbacRules = [
      { path: "/configuracoes", allowed: permissions.canManageSettings },
      { path: "/usuarios",      allowed: permissions.canManageUsers },
      { path: "/auditoria",     allowed: permissions.canViewAudit },
      { path: "/processos/novo",allowed: permissions.canCreateProcess, fallback: "/processos" },
      { path: "/movimentacoes", allowed: permissions.canManageMovements },
    ];

    for (const rule of rbacRules) {
      if (path.startsWith(rule.path) && !rule.allowed) {
        throw redirect({ to: rule.fallback || "/" });
      }
    }

    return {
      session,
      profile: resolvedProfile || { role, is_active: true },
      role,
      permissions,
    };
  },
  component: AppLayout,
  pendingComponent: () => (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        <p className="text-sm font-black uppercase tracking-widest text-muted-foreground animate-pulse">Carregando Sistema...</p>
      </div>
    </div>
  ),
});
