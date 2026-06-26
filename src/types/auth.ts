import { UserRole, Permissions } from "@/lib/auth-utils";
import { Session } from "@supabase/supabase-js";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  is_active: boolean;
  setor: string | null;
  secretaria: string | null;
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthContextType {
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  permissions: Permissions;
  role: UserRole | undefined;
}
