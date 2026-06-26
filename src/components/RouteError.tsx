import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCcw, ArrowLeft, WifiOff } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

interface RouteErrorProps {
  error: Error;
  reset: () => void;
}

export function RouteError({ error, reset }: RouteErrorProps) {
  const navigate = useNavigate();

  const isAuthError =
    error.message?.includes("Unauthorized") ||
    error.message?.includes("JWT") ||
    error.message?.includes("401") ||
    error.message?.includes("403") ||
    error.message?.includes("Invalid token");

  const isNetworkError =
    error.message?.includes("fetch") ||
    error.message?.includes("network") ||
    error.message?.includes("Failed to fetch") ||
    error.message?.includes("NetworkError");

  // Redirecionar automaticamente em erros de autenticação
  useEffect(() => {
    if (isAuthError) {
      navigate({ to: "/login" });
    }
  }, [isAuthError, navigate]);

  if (isAuthError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4" />
        <p className="text-sm text-muted-foreground">Sessão expirada. Redirecionando...</p>
      </div>
    );
  }

  if (isNetworkError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center animate-in fade-in duration-500">
        <div className="h-20 w-20 rounded-3xl bg-amber-100 text-amber-500 flex items-center justify-center mb-6">
          <WifiOff className="h-10 w-10" />
        </div>
        <h2 className="text-2xl font-black text-foreground uppercase tracking-tight mb-2">
          Sem Conexão
        </h2>
        <p className="text-muted-foreground font-medium text-sm max-w-md mb-8">
          Verifique sua conexão com a internet e tente novamente.
        </p>
        <Button
          onClick={() => window.location.reload()}
          className="rounded-xl font-black uppercase tracking-widest text-xs h-12 px-8 gap-2"
        >
          <RefreshCcw className="h-4 w-4" />
          Tentar Novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center animate-in fade-in duration-500">
      <div className="h-20 w-20 rounded-3xl bg-destructive/10 text-destructive flex items-center justify-center mb-6 shadow-soft">
        <AlertCircle className="h-10 w-10" />
      </div>

      <h2 className="text-2xl font-black text-foreground uppercase tracking-tight mb-2">
        Ops! Algo deu errado
      </h2>

      <p className="text-muted-foreground font-medium text-sm max-w-md mb-8">
        Ocorreu um erro ao carregar esta página.
        {import.meta.env.DEV && error.message && (
          <span className="block mt-2 text-[10px] font-mono bg-slate-100 p-2 rounded-lg text-slate-500">
            Erro: {error.message}
          </span>
        )}
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button
          variant="outline"
          onClick={() => navigate({ to: ".." as Parameters<typeof navigate>[0]["to"] })}
          className="rounded-xl font-bold uppercase tracking-widest text-xs h-12 px-6 gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Button>
        <Button
          onClick={() => reset()}
          className="rounded-xl font-black uppercase tracking-widest text-xs h-12 px-8 gap-2 shadow-soft hover:shadow-premium transition-all"
        >
          <RefreshCcw className="h-4 w-4" />
          Tentar Novamente
        </Button>
      </div>
    </div>
  );
}
