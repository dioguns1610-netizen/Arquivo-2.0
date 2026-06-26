import { Inbox, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  title: string;
  description?: string;
  cta?: {
    label: string;
    onClick: () => void;
  };
}

export function PagePlaceholder({ title, description, cta }: Props) {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl font-black tracking-tight text-foreground uppercase">{title}</h2>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>

      <div className="rounded-[40px] border-4 border-dashed border-slate-100 bg-slate-50/50 py-24 flex flex-col items-center justify-center text-center">
        <div className="w-24 h-24 bg-white rounded-3xl shadow-soft flex items-center justify-center mb-8 rotate-3 group hover:rotate-0 transition-transform duration-500">
          <Inbox className="w-12 h-12 text-slate-200" />
        </div>
        <h3 className="text-xl font-black text-slate-700 uppercase tracking-tight">Ainda não há nada por aqui</h3>
        <p className="text-muted-foreground max-w-sm mx-auto mt-2 font-medium">
          Parece que esta lista está vazia ou a funcionalidade ainda será integrada.
        </p>
        
        {cta && (
          <Button onClick={cta.onClick} className="mt-8 rounded-2xl px-10 h-12 font-black uppercase tracking-widest shadow-soft">
            {cta.label}
          </Button>
        )}
      </div>
    </div>
  );
}

