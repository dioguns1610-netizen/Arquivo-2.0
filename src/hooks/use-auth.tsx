import { useRouteContext } from "@tanstack/react-router";
import { UserRole, Permissions } from "@/lib/auth-utils";
import { UserProfile, AuthContextType } from "@/types/auth";

export function useAuth() {
  const context = useRouteContext({ from: '/_authenticated' }) as AuthContextType;
  
  if (!context?.profile && !context?.session) {
    return {
      user: null,
      profile: null as UserProfile | null,
      permissions: null as unknown as Permissions,
      isLoading: false,
      isAuthenticated: false,
      isInactive: false,
      role: undefined as UserRole | undefined
    };
  }

  const profile = context.profile as UserProfile;
  const user = context.session?.user || {
    id: profile?.id,
    email: profile?.email,
  };

  return {
    user,
    profile,
    permissions: context.permissions,
    isLoading: false,
    isAuthenticated: true,
    isInactive: profile?.is_active === false,
    role: context.role
  };
}

