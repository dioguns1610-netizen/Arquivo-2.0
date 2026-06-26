import { supabase } from "@/integrations/supabase/client";

export const UserService = {
  async getUsers(filters?: { role?: string; is_active?: boolean; search?: string }) {
    let query = supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters?.role) {
      query = query.eq("role", filters.role);
    }
    
    if (filters?.is_active !== undefined) {
      query = query.eq("is_active", filters.is_active);
    }

    if (filters?.search) {
      query = query.or(`full_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async updateProfile(id: string, data: any) {
    const { error } = await supabase
      .from("profiles")
      .update(data)
      .eq("id", id);
    if (error) throw error;
  },

  async toggleUserStatus(id: string, currentStatus: boolean) {
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: !currentStatus })
      .eq("id", id);
    if (error) throw error;
  }
};
