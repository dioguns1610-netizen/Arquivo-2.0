import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";

const DigitalizacaoComponent = lazy(() => import("@/components/digitalizacao/DigitalizacaoPage"));

export const Route = createFileRoute("/_authenticated/digitalizacao")({
  component: () => (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
      <DigitalizacaoComponent />
    </Suspense>
  ),
});
