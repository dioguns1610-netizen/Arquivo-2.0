import { useQuery } from "@tanstack/react-query";
import { UserService } from "@/services/userService";

export function useUsers(filters?: { role?: string; is_active?: boolean; search?: string }) {
  return useQuery({
    queryKey: ["users", JSON.stringify(filters)],
    queryFn: () => UserService.getUsers(filters),
    staleTime: 10 * 60 * 1000,
  });
}
