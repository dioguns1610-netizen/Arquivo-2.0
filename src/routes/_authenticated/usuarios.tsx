import { memo, useState, useMemo, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { 
  Users as UsersIcon, 
  UserPlus, 
  Search, 
  MoreHorizontal,
  Edit2,
  UserCheck,
  UserX,
  Loader2,
  Camera
} from "lucide-react";
import { useUsers } from "@/hooks/use-users";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAction } from "@/lib/auth-utils";
import { format } from "date-fns";
import { useServerFn } from "@tanstack/react-start";
import { createNewUser, updateUserProfile, toggleUserStatus } from "@/lib/user-management.functions";
import { InviteUserModal } from "@/components/usuarios/InviteUserModal";
import { EditUserModal } from "@/components/usuarios/EditUserModal";
import { UserService } from "@/services/userService";

export const Route = createFileRoute("/_authenticated/usuarios")({
  component: UsersPage,
});

const ROLE_CONFIG: Record<string, { label: string; class: string }> = {
  master: { label: "Master", class: "bg-purple-100 text-purple-700 border-purple-200" },
  admin: { label: "Administrador", class: "bg-blue-100 text-blue-700 border-blue-200" },
  arquivista: { label: "Arquivista", class: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  protocolo: { label: "Protocolo", class: "bg-orange-100 text-orange-700 border-orange-200" },
  auditor: { label: "Auditor", class: "bg-violet-100 text-violet-700 border-violet-200" },
  consulta: { label: "Consulta", class: "bg-slate-100 text-slate-700 border-slate-200" },
};

function UsersPage() {
  const { profile: loggedInProfile } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: users, isLoading, refetch } = useUsers({ search: searchTerm });
  const inviteUser = useServerFn(createNewUser);
  const updateUser = useServerFn(updateUserProfile);
  const setUserStatus = useServerFn(toggleUserStatus);

  const isMaster = loggedInProfile?.role === "master";

  const handleToggleStatus = async (user: any) => {
    if (user.role === 'master') {
      toast.error("O usuário Master não pode ser desativado");
      return;
    }

    const action = user.is_active ? "desativar" : "ativar";
    if (!confirm(`Tem certeza que deseja ${action} o usuário ${user.full_name}?`)) return;

    try {
      await setUserStatus({ data: { id: user.id, is_active: !user.is_active } });

      toast.success(`Usuário ${user.is_active ? "desativado" : "ativado"} com sucesso`);
      refetch();
    } catch (error: any) {
      toast.error("Erro ao alterar status", { description: error.message });
    }
  };

  const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const data = {
      email: formData.get("email") as string,
      full_name: formData.get("full_name") as string,
      role: formData.get("role") as string,
      setor: formData.get("setor") as string,
      secretaria: formData.get("secretaria") as string,
      redirect_origin: window.location.origin,
    };

    try {
      await inviteUser({ data });
      
      await logAction({
        action: "USER_INVITED",
        tabela: "profiles",
        metadata: { ...data }
      });
      toast.success("Usuário convidado com sucesso");
      setIsInviteModalOpen(false);
      refetch();
    } catch (error: any) {
      toast.error("Erro ao convidar usuário", { description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const updateData = {
      full_name: formData.get("full_name") as string,
      role: formData.get("role") as string,
      setor: formData.get("setor") as string,
      secretaria: formData.get("secretaria") as string,
    };

    try {
      await updateUser({ data: { id: selectedUser.id, ...updateData } });

      toast.success("Usuário atualizado com sucesso");
      setIsEditModalOpen(false);
      refetch();
    } catch (error: any) {
      toast.error("Erro ao atualizar usuário", { description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5MB

  const handleAvatarUpload = async (userId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Formato inválido", { description: "Envie uma imagem JPG, PNG ou WEBP." });
      if (e.target) e.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_SIZE) {
      toast.error("Arquivo muito grande", { description: "O tamanho máximo é 5 MB." });
      if (e.target) e.target.value = "";
      return;
    }

    
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `avatar-${Date.now()}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      // Upload do arquivo
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      // Obtém URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // Atualiza o perfil no banco usando a server function
      await updateUser({ data: { id: userId, avatar_url: publicUrl } });

      toast.success("Avatar atualizado!");
      refetch();
    } catch (error: any) {
      toast.error("Erro no upload", { description: error.message });
    } finally {
      if (e.target) e.target.value = "";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground uppercase tracking-tight flex items-center gap-2">
            Gerenciamento de Usuários
            <Badge variant="secondary" className="ml-2 font-black text-primary">
              {users?.length || 0}
            </Badge>
          </h1>
          <p className="text-muted-foreground font-medium text-sm">Administre os acessos e permissões do sistema</p>
        </div>
        <Button 
          onClick={() => setIsInviteModalOpen(true)}
          className="rounded-xl font-black uppercase tracking-widest gap-2 shadow-soft hover:shadow-premium transition-all"
        >
          <UserPlus className="h-4 w-4" />
          Convidar Usuário
        </Button>
      </div>

      <div className="bg-card rounded-3xl p-6 shadow-gold border-2 border-gold/60 space-y-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por nome ou e-mail..." 
            className="pl-11 h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-100">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Usuário</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Perfil</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Setor</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Status</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Cadastro</th>
                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array(3).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-6 py-4"><Skeleton className="h-12 w-full" /></td></tr>
                ))
              ) : users?.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative group">
                        <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center font-black text-primary border-2 border-white shadow-soft overflow-hidden">
                          {user.avatar_url ? (
                            <img src={user.avatar_url} alt={user.full_name || "Avatar"} className="h-full w-full object-cover" />
                          ) : (
                            (user.full_name as string)?.substring(0, 2).toUpperCase() || "??"
                          )}
                        </div>
                        <label className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                          <Camera className="h-4 w-4 text-white" />
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*"
                            onChange={(e) => handleAvatarUpload(user.id, e)}
                          />
                        </label>
                      </div>
                      <div>
                        <p className="text-xs font-black text-foreground">{user.full_name}</p>
                        <p className="text-[10px] font-medium text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant="outline" className={cn("text-[9px] font-black uppercase tracking-widest", ROLE_CONFIG[user.role || 'consulta'].class)}>
                      {ROLE_CONFIG[user.role || 'consulta'].label}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-slate-600">{user.setor || "Não informado"}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className={cn("h-1.5 w-1.5 rounded-full", user.is_active ? "bg-emerald-500 shadow-[0_0_8px_#10b981]" : "bg-slate-300")} />
                      <span className={cn("text-[10px] font-black uppercase tracking-widest", user.is_active ? "text-emerald-600" : "text-slate-400")}>
                        {user.is_active ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-slate-400">
                      {user.created_at ? format(new Date(user.created_at), "dd/MM/yy") : "---"}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-1">
                      {((isMaster) || (user.role !== 'master')) && (user.id !== loggedInProfile?.id) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                              <MoreHorizontal className="h-4 w-4 text-slate-400" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-2xl border-slate-100 shadow-premium p-1.5 min-w-[160px]">
                            <DropdownMenuItem 
                              className="text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
                                onClick={() => {
                                setSelectedUser(user);
                                setIsEditModalOpen(true);
                              }}
                            >
                              <Edit2 className="h-3.5 w-3.5" /> Editar Perfil
                            </DropdownMenuItem>
                            {user.role !== 'master' && (
                              <DropdownMenuItem 
                                className={cn(
                                  "text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer",
                                  user.is_active ? "text-destructive" : "text-emerald-600"
                                )}
                                onClick={() => handleToggleStatus(user)}
                              >
                                {user.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                                {user.is_active ? "Desativar" : "Ativar"}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}

                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <InviteUserModal 
        isOpen={isInviteModalOpen} 
        onOpenChange={setIsInviteModalOpen} 
        onSubmit={handleInvite} 
        isSubmitting={isSubmitting} 
        isMaster={isMaster} 
      />

      <EditUserModal 
        isOpen={isEditModalOpen} 
        onOpenChange={setIsEditModalOpen} 
        onSubmit={handleUpdate} 
        isSubmitting={isSubmitting} 
        selectedUser={selectedUser} 
        isMaster={isMaster} 
      />
    </div>
  );
}

