import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface SearchResult {
  label: string;
  value: string;
}

export function useDynamicSearch() {
  const [isLoading, setIsLoading] = useState(false);

  const searchEntidades = useCallback(async (query: string): Promise<SearchResult[]> => {
    if (!query || query.length < 2) return [];

    setIsLoading(true);
    try {
      // Nota: tabela 'entidades' não possui coluna deleted_at
      const { data, error } = await supabase
        .from("entidades")
        .select("id, nome_razao_social")
        .ilike("nome_razao_social", `%${query}%`)
        .limit(10);

      if (error) throw error;

      return (data || []).map((e) => ({
        label: e.nome_razao_social,
        value: e.id,
      }));
    } catch (error) {
      console.error("Error searching entidades:", error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const searchUniqueValues = useCallback(async (
    table: string,
    column: string,
    query: string,
  ): Promise<SearchResult[]> => {
    if (!query || query.length < 2) return [];

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from(table as Parameters<typeof supabase.from>[0])
        .select(column)
        .ilike(column, `%${query}%`)
        .not(column, "is", null)
        .limit(50);

      if (error) throw error;

      const uniqueValues = Array.from(
        new Set((data || []).map((item) => (item as Record<string, unknown>)[column])),
      );

      return uniqueValues.slice(0, 10).map((val) => ({
        label: String(val),
        value: String(val),
      }));
    } catch (error) {
      console.error(`Error searching unique values for ${column} in ${table}:`, error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { isLoading, searchEntidades, searchUniqueValues };
}
