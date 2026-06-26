import { memo } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Archive,
  FileText,
  FilePlus,
  ArrowLeftRight,
  ScanLine,
  Users,
  ShieldCheck,
  BarChart3,
  Settings,
  Building2,
  LogOut,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useBranding } from "@/hooks/use-branding";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { logSessionEnd } from "@/lib/auth-utils";
import brasaoTrindade from "@/assets/brasao-trindade.png.asset.json";

const items = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "canViewDashboard" },
  { to: "/arquivos", label: "Arquivos", icon: Archive, permission: "canManageFiles" },
  { to: "/processos", label: "Lista de Processos", icon: FileText, permission: "canManageProcesses" },
  { to: "/processos/novo", label: "Cadastro de Processo", icon: FilePlus, permission: "canCreateProcess" },
  { to: "/movimentacoes", label: "Retirada/Devolução", icon: ArrowLeftRight, permission: "canManageMovements" },
  { to: "/digitalizacao", label: "Digitalização", icon: ScanLine, permission: "canDigitalize" },
  { to: "/usuarios", label: "Usuários", icon: Users, permission: "canManageUsers" },
  { to: "/auditoria", label: "Auditoria", icon: ShieldCheck, permission: "canViewAudit" },
  { to: "/relatorios", label: "Relatórios", icon: BarChart3, permission: "canViewReports" },
  { to: "/localizar", label: "Localizar", icon: Search, permission: "canViewDashboard" },
  { to: "/entidades", label: "Entidades", icon: Building2, permission: "canManageProcesses" },
  { to: "/configuracoes", label: "Configurações", icon: Settings, permission: "canManageSettings" },

] as const;

export const SidebarContent = memo(({ onNavigate }: { onNavigate?: () => void }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { profile, user, permissions, isLoading } = useAuth();
  const { data: branding } = useBranding();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    if (user) await logSessionEnd(user.id);
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Erro ao sair");
    } else {
      queryClient.clear();
      toast.success("Sessão encerrada com segurança");
      navigate({ to: "/login" });
    }
  };

  const filteredItems = items.filter(item => 
    !item.permission || (permissions as any)[item.permission]
  );

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-[oklch(0.36_0.07_152)] to-[oklch(0.28_0.07_152)] text-sidebar-foreground">
      <div className="flex flex-col items-center gap-3 px-5 pb-6 pt-9 text-center">
        <div className="flex h-24 w-24 items-center justify-center drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)]">
          <img
            src={branding?.logo_url || brasaoTrindade.url}
            alt="Brasão da Prefeitura Municipal de Trindade"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="flex w-full flex-col leading-tight overflow-hidden">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-soft/90">
            {branding?.org_name || "Prefeitura Municipal de"}
          </span>
          <span className="text-xl font-black uppercase tracking-wide text-gold">
            {branding?.org_city || "Trindade"}
          </span>
          <span className="mt-1 text-2xl font-black tracking-[0.15em] text-gold-soft">
            {branding?.system_name || "SGAM"}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {filteredItems.map((item) => {
          const active =
            item.to === "/"
              ? pathname === "/"
              : pathname === item.to || pathname.startsWith(item.to + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to as any}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
                active
                  ? "bg-[var(--sidebar-active-bg)] font-bold text-[var(--sidebar-active-fg)] shadow-gold"
                  : "font-medium text-sidebar-foreground hover:bg-white/10 hover:text-gold-soft",
              )}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Link
            to="/configuracoes"
            className="group flex flex-1 items-center gap-3 transition-opacity hover:opacity-80"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-soft text-sm font-black text-primary border-2 border-gold shadow-gold overflow-hidden">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                profile?.full_name?.substring(0, 2).toUpperCase() || "..."
              )}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-bold text-gold-soft">
                {isLoading ? "Carregando..." : (profile?.full_name || "Usuário")}
              </p>
              <p className="truncate text-[10px] text-sidebar-foreground uppercase font-bold tracking-widest">
                {profile?.role || "..."}
              </p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="h-8 w-8 text-sidebar-foreground hover:text-gold hover:bg-white/10 transition-colors"
            title="Encerrar Sessão"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
});
SidebarContent.displayName = "SidebarContent";
