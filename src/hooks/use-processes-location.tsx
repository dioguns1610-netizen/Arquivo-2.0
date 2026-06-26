import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useProcessesInLocation(path: {
  setor_arquivo?: string;
  sala?: string;
  fileira?: string;
  estante?: string;
  prateleira?: string;
  caixa?: string;
}) {
  return useQuery({
    queryKey: ["processes-location", path],
    queryFn: async () => {
      let query = supabase
        .from("processos")
        .select(`
          *,
          entidades (nome_razao_social, documento),
          profiles!processos_created_by_fkey (full_name)
        `)
        .is("deleted_at", null);

      // Se path estiver vazio (Arquivo Geral), não aplica filtros de localização
      if (Object.keys(path).length > 0) {
        if (path.setor_arquivo) query = query.eq("setor_arquivo", path.setor_arquivo);
        if (path.sala) query = query.eq("sala_galpao", path.sala);
        if (path.fileira) query = query.eq("fileira", path.fileira);
        if (path.estante) query = query.eq("estante", path.estante);
        if (path.prateleira) query = query.eq("prateleira", path.prateleira);
        if (path.caixa) query = query.eq("caixa", path.caixa);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    }
  });
}
