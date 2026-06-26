import { useState, useEffect } from "react";
import { Input } from "./ui/input";

interface MaskedInputProps extends React.ComponentProps<"input"> {
  mask: "cpf" | "cnpj" | "date" | "currency" | "phone";
}

export function MaskedInput({ mask, value, onChange, onFocus, ...props }: MaskedInputProps) {
  const [displayValue, setDisplayValue] = useState(value?.toString() || "");

  useEffect(() => {
    setDisplayValue(applyMask(value?.toString() || "", mask));
  }, [value, mask]);

  const applyMask = (val: string, type: string) => {
    if (type === "currency") {
      let raw = val.replace(/\D/g, "");
      if (!raw) return "";
      
      const numberValue = parseInt(raw, 10) / 100;
      return new Intl.NumberFormat("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(numberValue);
    }

    let raw = val.replace(/\D/g, "");

    if (type === "cpf") {
      return raw
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
        .substring(0, 14);
    }

    if (type === "cnpj") {
      return raw
        .replace(/^(\d{2})(\d)/, "$1.$2")
        .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1/$2")
        .replace(/(\d{4})(\d)/, "$1-$2")
        .substring(0, 18);
    }

    if (type === "date") {
      return raw
        .replace(/(\d{2})(\d)/, "$1/$2")
        .replace(/(\d{2})(\d)/, "$1/$2")
        .substring(0, 10);
    }

    return val;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = applyMask(e.target.value, mask);
    setDisplayValue(masked);

    if (onChange) {
      let outValue: string;
      if (mask === "currency") {
        outValue = masked.replace(/\./g, "").replace(",", "");
      } else {
        outValue = masked.replace(/\D/g, "");
      }
      const event = { ...e, target: { ...e.target, value: outValue } };
      onChange(event as any);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    // Seleciona o conteúdo ao focar — permite substituir o valor inteiro de uma vez
    e.target.select();
    onFocus?.(e);
  };

  return <Input {...props} value={displayValue} onChange={handleChange} onFocus={handleFocus} />;
}
