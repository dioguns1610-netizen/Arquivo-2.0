import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, maxLength, onFocus, ...props }, ref) => {
    // Limites padrão: 20 para números, 400 para os demais
    const defaultMaxLength = type === "number" ? 20 : 400;

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      // Seleciona todo o conteúdo ao focar para permitir substituição rápida
      const t = e.target;
      // Apenas para tipos editáveis de texto
      if (!type || ["text", "search", "tel", "url", "password", "number"].includes(type)) {
        requestAnimationFrame(() => {
          try { t.select(); } catch {}
        });
      }
      onFocus?.(e);
    };

    return (
      <input
        type={type}
        maxLength={maxLength ?? defaultMaxLength}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        onFocus={handleFocus}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
