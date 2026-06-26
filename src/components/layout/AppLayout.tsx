import { useState } from "react";
import { Outlet, useRouterState, Link, useNavigate } from "@tanstack/react-router";
import { Menu, Search, User } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarContent } from "./Sidebar";
import { useAuth } from "@/hooks/use-auth";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/arquivos": "Arquivos",
  "/processos": "Processos",
  "/processos/novo": "Novo Processo",
  "/movimentacoes": "Retirada / Devolução",
  "/digitalizacao": "Digitalização",
  "/localizar": "Localizar",
  "/entidades": "Entidades",
  "/relatorios": "Relatórios",
  "/auditoria": "Auditoria",
  "/usuarios": "Usuários",
  "/configuracoes": "Configurações",
  "/perfil": "Meu Perfil",
};

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { profile, isLoading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const title =
    titles[pathname] ??
    (pathname.startsWith("/processos/") ? "Detalhes do Processo" : "SGAM");

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar — deep green panel */}
      <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 p-3 md:block">
        <div className="relative z-10 h-full w-full overflow-hidden rounded-tr-[2rem] rounded-br-[2rem] border-r-2 border-gold/40 shadow-premium">
          <SidebarContent />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar — parchment with green title and a gold baseline */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 overflow-hidden bg-parchment px-4 text-foreground shadow-soft border-b-2 border-gold/50 md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-primary hover:bg-primary/10 md:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <h1 className="relative z-10 text-xl font-black uppercase tracking-wider text-primary md:text-2xl">
            {title}
          </h1>

          <div className="relative z-10 ml-auto flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Busca rápida por número..."
                className="h-10 w-64 rounded-full border border-gold/50 bg-card pl-9 text-foreground shadow-soft focus-visible:ring-gold"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const val = e.currentTarget.value.trim();
                    if (!val) return;
                    navigate({ to: "/processos", search: { searchTerm: val } });
                  }
                }}
              />
            </div>
            
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0" title="Meu Perfil">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground shadow-gold overflow-hidden border-2 border-gold">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
                    ) : (
                      isLoading ? "..." : (profile?.full_name?.substring(0, 2).toUpperCase() || "??")
                    )}
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2 shadow-premium">
                <div className="px-2 py-2 mb-2 border-b border-slate-50">
                  <p className="text-xs font-black text-slate-900 uppercase truncate">{profile?.full_name}</p>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{profile?.role}</p>
                </div>
                <DropdownMenuItem asChild className="text-[10px] font-bold uppercase tracking-widest gap-2 cursor-pointer py-2.5">
                  <Link to="/perfil">
                    <User className="h-3.5 w-3.5" /> Meu Perfil
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
