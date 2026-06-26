import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ShieldAlert, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logSessionEnd } from "@/lib/auth-utils";

export const Route = createFileRoute("/inativo")({
  component: InativoPage,
});

function InativoPage() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (user) await logSessionEnd(user.id);
    await supabase.auth.signOut();
    toast.success("Sessão encerrada");
    navigate({ to: "/login" });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-4 text-white">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="flex justify-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-red-500/20 text-red-500 shadow-[0_0_50px_rgba(239,68,68,0.2)]">
            <ShieldAlert className="h-12 w-12" />
          </div>
        </div>
        
        <div className="space-y-4">
          <h1 className="text-4xl font-black uppercase tracking-tighter">Conta Inativa</h1>
          <p className="text-slate-400 font-medium leading-relaxed">
            Seu acesso ao Sistema de Gestão de Arquivo Municipal foi desativado por um administrador.
          </p>
          <div className="rounded-2xl bg-slate-900 p-6 border border-slate-800">
            <p className="text-sm font-bold text-slate-300 uppercase tracking-widest mb-2">O que fazer?</p>
            <p className="text-sm text-slate-500">
              Entre em contato com o administrador do sistema ou o setor de TI da prefeitura para solicitar a reativação da sua conta.
            </p>
          </div>
        </div>

        <Button
          onClick={handleLogout}
          variant="outline"
          className="h-14 w-full rounded-2xl border-slate-800 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-white transition-all font-bold uppercase tracking-widest gap-3"
        >
          <LogOut className="h-5 w-5" />
          Encerrar Sessão
        </Button>
      </div>
    </div>
  );
}
