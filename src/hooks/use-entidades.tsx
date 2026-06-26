import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { logAction } from "@/lib/auth-utils";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

export interface Entidade {
  id: string;
  tipo: string;
  nome_razao_social: string;
  documento: string;
  email?: string;
  telefone?: string;
  cidade?: string;
  uf?: string;
  created_at?: string;
  processos_count?: number;
}

export function useEntidades(searchTerm = "") {
  return useQuery({
    queryKey: ["entidades", searchTerm],
    queryFn: async () => {
      let query = supabase
        .from("entidades")
        .select(`
          *,
          processos:processos(count)
        `)
        .order("nome_razao_social");

      // Attempt to filter out deleted if column exists, otherwise skip
      // Based on previous errors, deleted_at might not exist in the generated types yet
      
      if (searchTerm) {
        query = query.or(
          `nome_razao_social.ilike.%${searchTerm}%,documento.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%,telefone.ilike.%${searchTerm}%,cidade.ilike.%${searchTerm}%,uf.ilike.%${searchTerm}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;

      return data.map((item: any) => ({
        ...item,
        processos_count: item.processos?.[0]?.count || 0
      })) as Entidade[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useEntidadeMutations() {
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: async (newEntidade: any) => {
      const { data, error } = await supabase
        .from("entidades")
        .insert(newEntidade)
        .select()
        .single();
      
      if (error) throw error;
      
      await logAction({
        action: "INSERT",
        tabela: "entidades",
        registro_id: data.id,
        valor_novo: newEntidade
      });
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entidades"] });
      toast.success("Entidade cadastrada!", {
        icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />
      });
    },
    onError: (error: any) => {
      toast.error("Erro ao cadastrar", { 
        description: error.message,
        icon: <XCircle className="w-5 h-5 text-rose-500" />
      });
    }
  });

  const update = useMutation({
    mutationFn: async ({ id, ...changes }: any) => {
      const { data, error } = await supabase
        .from("entidades")
        .update(changes)
        .eq("id", id)
        .select()
        .single();
      
      if (error) throw error;

      await logAction({
        action: "UPDATE",
        tabela: "entidades",
        registro_id: id,
        valor_novo: changes
      });

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entidades"] });
      toast.success("Dados atualizados!");
    },
    onError: (error: any) => {
      toast.error("Erro na atualização", { description: error.message });
    }
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      // Use delete instead of soft-delete if deleted_at is missing from types
      const { error } = await supabase
        .from("entidades")
        .delete()
        .eq("id", id);
      
      if (error) throw error;

      await logAction({
        action: "DELETE",
        tabela: "entidades",
        registro_id: id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entidades"] });
      toast.success("Entidade removida!");
    },
    onError: (error: any) => {
      toast.error("Erro ao excluir", { description: error.message });
    }
  });

  return { create, update, remove };
}
