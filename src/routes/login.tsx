import { createFileRoute, useNavigate, Link, redirect } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Loader2, Mail, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logSessionStart } from "@/lib/auth-utils";
import { useBranding } from "@/hooks/use-branding";
import trindadePostalAsset from "@/assets/trindade-login.jpg.asset.json";
const trindadePostal = trindadePostalAsset.url;
import brasaoTrindade from "@/assets/brasao-trindade.png.asset.json";

export const Route = createFileRoute("/login")({
  beforeLoad: async () => {
    // Acesso livre desativado. Exigindo login.
  },
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  
  const navigate = useNavigate();
  const { data: branding } = useBranding();

  useEffect(() => {
    if (lockoutUntil) {
      const timer = setTimeout(() => {
        if (Date.now() >= lockoutUntil) {
          setLockoutUntil(null);
          setLoginAttempts(0);
        }
      }, lockoutUntil - Date.now());
      return () => clearTimeout(timer);
    }
  }, [lockoutUntil]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (lockoutUntil && Date.now() < lockoutUntil) {
      toast.error(`Muitas tentativas. Aguarde alguns segundos.`);
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        
        if (newAttempts >= 5) {
          setLockoutUntil(Date.now() + 30000);
          toast.error("Muitas tentativas malsucedidas", {
            description: "Acesso bloqueado por 30 segundos.",
          });
        } else {
          toast.error("Acesso negado", {
            description: "E-mail ou senha incorretos",
          });
        }
      } else if (data.user) {
        await logSessionStart(data.user.id);
        toast.success("Bem-vindo ao SGAM");
        navigate({ to: "/" });
      }
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("E-mail enviado", {
        description: "Verifique sua caixa de entrada para redefinir a senha.",
      });
      setIsRecovering(false);
    } catch (error: any) {
      const msg = error?.message || error?.details || "Erro inesperado";
      toast.error("Operação falhou", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen overflow-hidden relative bg-[oklch(0.30_0.05_150)]">
      {/* Trindade postcard background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${trindadePostal})` }}
        aria-hidden
      />
      {/* Institutional green overlay for subtle transparency */}
      <div className="absolute inset-0 bg-gradient-to-br from-[oklch(0.30_0.05_150_/_0.92)] via-[oklch(0.36_0.07_152_/_0.85)] to-[oklch(0.28_0.06_150_/_0.92)]" />
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[oklch(0.72_0.13_84_/_0.12)] rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[oklch(0.48_0.13_152_/_0.18)] rounded-full blur-[120px]" />

      {/* Left Side - Brand (Hidden on Mobile) */}
      <div className="hidden lg:flex w-1/2 flex-col items-center justify-center p-12 text-parchment z-10">
        <div className="max-w-md">
          <div className="mb-8 flex h-24 w-24 items-center justify-center rounded-3xl bg-[oklch(0.995_0.005_92)] shadow-gold overflow-hidden ring-2 ring-gold/60">
            {branding?.logo_url ? (
              <img src={branding.logo_url} alt="Logo" className="h-full w-full object-cover" />
            ) : (
              <img src={brasaoTrindade.url} alt="Brasão de Trindade" className="h-full w-full object-contain p-1" />
            )}
          </div>
          <h1 className="text-7xl font-black tracking-tighter mb-4 text-parchment">{branding?.system_name || "SGAM"}</h1>
          <p className="text-2xl font-bold text-gold mb-6 italic uppercase tracking-wider">
            Inteligência em Gestão de Arquivos
          </p>
          <div className="h-1 w-20 bg-gold mb-8 rounded-full" />
          <p className="text-lg text-parchment/80 leading-relaxed font-medium text-justify">
            O Sistema de Gestão de Arquivo Municipal de <strong className="text-gold">Trindade — Goiás</strong> centraliza,
            digitaliza e organiza o fluxo documental da administração pública com segurança absoluta e rastreabilidade total.
          </p>
        </div>
      </div>


      {/* Right Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12 z-10">
        <div className="w-full max-w-md bg-card/95 backdrop-blur-sm rounded-[32px] p-10 lg:p-14 shadow-premium border-2 border-gold/40 transform transition-all">
          
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground overflow-hidden">
              {branding?.logo_url ? (
                <img src={branding.logo_url} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                <img src={brasaoTrindade.url} alt="Brasão de Trindade" className="h-full w-full object-contain p-0.5" />
              )}
            </div>
            <h1 className="text-2xl font-black text-foreground">{branding?.system_name || "SGAM"}</h1>
          </div>

          <div className="mb-10">
            <h2 className="text-3xl font-black text-foreground uppercase tracking-tight">
              {isRecovering ? "Recuperar Acesso" : "Acesso Restrito"}
            </h2>
            <p className="mt-2 text-muted-foreground font-medium">
              {isRecovering 
                ? "Informe seu e-mail para receber as instruções." 
                : "Identifique-se para acessar o painel de gestão de Trindade — GO."}
            </p>
          </div>

          {isRecovering ? (
            <form onSubmit={handlePasswordRecovery} className="space-y-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">E-mail Institucional</Label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input 
                    type="email" 
                    placeholder="seu@municipio.gov" 
                    className="h-14 pl-12 rounded-2xl border-border focus:ring-primary focus:border-primary text-base font-medium"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={isLoading}
                className="h-14 w-full rounded-2xl bg-primary font-black uppercase tracking-wider text-primary-foreground shadow-premium hover:bg-primary/90 active:scale-[0.98] transition-all"
              >
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Enviar Instruções"}
              </Button>
              <button
                type="button"
                onClick={() => setIsRecovering(false)}
                className="flex items-center justify-center w-full gap-2 text-sm font-bold text-muted-foreground hover:text-foreground transition-colors uppercase tracking-widest"
              >
                <ArrowLeft className="h-4 w-4" /> Voltar ao Login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">E-mail</Label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input 
                    type="email" 
                    placeholder="seu@municipio.gov" 
                    className="h-14 pl-12 rounded-2xl border-border focus:ring-primary focus:border-primary text-base font-medium"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Senha</Label>
                  <button 
                    type="button"
                    onClick={() => setIsRecovering(true)}
                    className="text-[10px] font-bold uppercase tracking-widest text-primary hover:text-primary/80"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    className="h-14 pl-12 pr-12 rounded-2xl border-border focus:ring-primary focus:border-primary text-base font-medium"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              <Button
                type="submit"
                disabled={isLoading || !!lockoutUntil}
                className="h-14 w-full rounded-2xl bg-primary font-black uppercase tracking-wider text-primary-foreground shadow-premium hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Iniciar Sessão"}
              </Button>
            </form>
          )}

          <div className="mt-12 pt-8 border-t border-border flex items-center justify-center gap-2">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
              Gestão Municipal Protegida · Trindade — GO
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
