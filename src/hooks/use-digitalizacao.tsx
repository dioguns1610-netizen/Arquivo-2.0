import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useDigitalizacaoPendentes(searchTerm = "") {
  return useQuery({
    queryKey: ["digitalizacao-pendentes", searchTerm],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_digitalizacao_pendentes', { 
        p_search: searchTerm,
        p_limit: 20
      });
      
      if (error) throw error;
      return data as any[];
    },
    staleTime: 2 * 60 * 1000,
  });
}
