import * as React from "react";
import { Check, ChevronsUpDown, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  PopoverAnchor,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";

interface Option {
  label: string;
  value: string;
}

interface AutocompleteProps {
  options?: Option[];
  fetchOptions?: (query: string) => Promise<Option[]>;
  value: string;
  onChange: (value: string) => void;
  onInputChange?: (value: string) => void;
  placeholder?: string;
  emptyMessage?: string;
  className?: string;
  isLoading?: boolean;
  disabled?: boolean;
  allowCustom?: boolean;
  maxLength?: number;
}

export function Autocomplete({
  options: initialOptions = [],
  fetchOptions,
  value,
  onChange,
  onInputChange,
  placeholder = "Selecione...",
  emptyMessage = "Nenhum resultado encontrado.",
  className,
  isLoading: externalLoading = false,
  disabled = false,
  allowCustom = true,
  maxLength,
}: AutocompleteProps) {
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState("");
  const [options, setOptions] = React.useState<Option[]>(initialOptions);
  const [internalLoading, setInternalLoading] = React.useState(false);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const isLoading = externalLoading || internalLoading;

  const normalize = React.useCallback((s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), []);

  const q = normalize(inputValue.trim());
  
  const displayedOptions = React.useMemo(() => {
    // Fallback to initialOptions when we have fetchOptions but no fetched results yet
    const baseOptions = (fetchOptions && !q && options.length === 0) ? initialOptions : options;
    
    if (fetchOptions || !q) {
      return baseOptions;
    }
    return baseOptions.filter((o) => normalize(o.label).includes(q));
  }, [fetchOptions, q, options, initialOptions, normalize]);

  const debouncedFetch = React.useRef(
    (() => {
      let timeoutId: any;
      return (query: string) => {
        if (timeoutId) clearTimeout(timeoutId);
        if (!fetchOptions) return;
        
        timeoutId = setTimeout(async () => {
          setInternalLoading(true);
          try {
            const results = await fetchOptions(query);
            setOptions(results);
          } catch (error) {
            console.error("Autocomplete fetch error:", error);
          } finally {
            setInternalLoading(false);
          }
        }, 300);
      };
    })()
  ).current;

  // Sync internal options with prop options if provided
  React.useEffect(() => {
    if (!fetchOptions) {
      setOptions(initialOptions);
    }
  }, [initialOptions, fetchOptions]);

  // Sync with value changes from outside (e.g. initial load)
  React.useEffect(() => {
    const selectedOption = options.find((option) => option.value === value);
    if (selectedOption) {
      setInputValue(selectedOption.label);
    } else if (allowCustom && value) {
      setInputValue(value);
    } else if (!value) {
      setInputValue("");
    }
  }, [value, options, allowCustom]);

  // Reset selected index when options change, but keep it within bounds
  React.useEffect(() => {
    setSelectedIndex(0);
  }, [displayedOptions]);

  const handleInputChange = (val: string) => {
    setInputValue(val);
    if (onInputChange) {
      onInputChange(val);
    }
    
    // If clearing, notify parent
    if (val === "") {
      onChange("");
    } else if (allowCustom) {
      onChange(val);
    }

    if (fetchOptions) {
      if (val.trim().length >= 2) {
        debouncedFetch(val);
      } else {
        setOptions(initialOptions);
      }
      if (val.length > 0 && !open) setOpen(true);
    }
  };

  const handleSelect = (currentValue: string) => {
    const option = options.find((opt) => opt.value === currentValue);
    if (option) {
      onChange(option.value);
      setInputValue(option.label);
    }
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (displayedOptions.length > 0) {
        setSelectedIndex((prev) => 
          prev < displayedOptions.length - 1 ? prev + 1 : prev
        );
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (open && displayedOptions.length > 0) {
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
      }
    } else if (e.key === "Enter") {
      if (open && displayedOptions.length > 0 && selectedIndex >= 0) {
        e.preventDefault();
        handleSelect(displayedOptions[selectedIndex].value);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setInputValue("");
    if (onInputChange) {
      onInputChange("");
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="relative w-full group">
            <Input
              value={inputValue}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              className={cn(
                "pr-10 h-12 rounded-xl transition-all",
                open && "ring-2 ring-primary border-transparent"
              )}
              onFocus={() => {
                if (!disabled) {
                  setOpen(true);
                  if (fetchOptions && options.length === 0) {
                    debouncedFetch(inputValue);
                  }
                }
              }}
              onClick={() => {
                if (!disabled) {
                  setOpen(true);
                }
              }}
              maxLength={maxLength}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {inputValue && !disabled && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1 hover:bg-slate-100 rounded-full text-muted-foreground transition-colors"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <ChevronsUpDown className="h-4 w-4 text-muted-foreground opacity-50" />
              )}
            </div>
          </div>
        </PopoverAnchor>
        <PopoverContent 
          className="w-[var(--radix-popover-trigger-width)] p-0 rounded-xl overflow-hidden shadow-2xl border-slate-100" 
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            const target = e.target as HTMLElement;
            if (target?.closest?.('.group')) {
              e.preventDefault();
            }
          }}
        >
          <Command 
            shouldFilter={false}
            value={displayedOptions[selectedIndex]?.value}
          >
            <CommandList className="max-h-[300px]">
              {displayedOptions.length === 0 && !isLoading && (
                <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
                  {emptyMessage}
                </CommandEmpty>
              )}
              <CommandGroup>
                {displayedOptions.map((option, index) => (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    onSelect={handleSelect}
                    className={cn(
                      "flex items-center justify-between py-3 px-4 cursor-pointer transition-colors",
                      selectedIndex === index ? "bg-slate-100" : "hover:bg-slate-50"
                    )}
                  >
                    <span className="font-medium text-slate-700">{option.label}</span>
                    <Check
                      className={cn(
                        "h-4 w-4 text-primary",
                        value === option.value ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
