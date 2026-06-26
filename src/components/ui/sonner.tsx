import { Toaster as Sonner } from "sonner";
import { CheckCircle2, XCircle, AlertTriangle, Info } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "group toast group-[.toaster]:bg-white group-[.toaster]:text-foreground group-[.toaster]:border-slate-100 group-[.toaster]:shadow-2xl rounded-2xl p-4",
          description: "group-[.toast]:text-slate-500 font-medium text-xs",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground font-black uppercase text-[10px] tracking-widest rounded-lg",
          cancelButton: "group-[.toast]:bg-slate-100 group-[.toast]:text-slate-500 font-bold uppercase text-[10px] tracking-widest rounded-lg",
          success: "group-[.toaster]:border-emerald-100 group-[.toaster]:bg-emerald-50/50",
          error: "group-[.toaster]:border-rose-100 group-[.toaster]:bg-rose-50/50",
          warning: "group-[.toaster]:border-amber-100 group-[.toaster]:bg-amber-50/50",
        },
      }}
      icons={{
        success: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
        error: <XCircle className="h-5 w-5 text-rose-500" />,
        warning: <AlertTriangle className="h-5 w-5 text-amber-500" />,
        info: <Info className="h-5 w-5 text-blue-500" />,
      }}
      {...props}
    />
  );
};

export { Toaster };

