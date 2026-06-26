import { useQuery } from "@tanstack/react-query";
import { ProcessoService } from "@/services/processoService";

export function useProcesso(id: string) {
  return useQuery({
    queryKey: ["processo", id],
    queryFn: () => ProcessoService.getProcessoById(id),
  });
}
