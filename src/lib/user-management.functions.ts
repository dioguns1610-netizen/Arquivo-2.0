import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type SupabaseAdminClient =
  typeof import("@/integrations/supabase/client.server")["supabaseAdmin"];

const ALLOWED_ROLES = ["master", "admin", "arquivista", "protocolo", "auditor", "consulta"] as const;

const createUserSchema = z.object({
  email: z.string().email(),
  full_name: z.string(),
  role: z.string(),
  setor: z.string().optional(),
  secretaria: z.string().optional(),
  redirect_origin: z.string().url().optional(),
});

const updateUserSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(1).max(255).optional(),
  role: z.enum(ALLOWED_ROLES).optional(),
  setor: z.string().max(255).optional(),
  secretaria: z.string().max(255).optional(),
  avatar_url: z.string().url().optional(),
});

const updateSelfSchema = z.object({
  full_name: z.string().min(1).max(255).optional(),
  setor: z.string().max(255).optional(),
  secretaria: z.string().max(255).optional(),
  avatar_url: z.string().url().optional(),
});

const toggleStatusSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean(),
});

async function assertCallerIsAdmin(supabaseAdmin: SupabaseAdminClient, userId: string) {
  const { data: callerProfile } = await supabaseAdmin
    .from("profiles")
    .select("role, full_name")
    .eq("id", userId)
    .single();

  if (!callerProfile || !["master", "admin"].includes(callerProfile.role || "")) {
    throw new Error("Não autorizado");
  }
  return callerProfile;
}

export const createNewUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => createUserSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // 1. Check if caller is master or admin
    const callerProfile = await assertCallerIsAdmin(supabaseAdmin, context.userId);

    // 2. Prevent admin from creating a master
    if (data.role === 'master' && callerProfile.role !== 'master') {
      throw new Error("Apenas o Master pode criar outro usuário Master");
    }

    // 3. Convidar usuário por e-mail (envia link para definir a primeira senha)
    const redirectTo = data.redirect_origin
      ? `${data.redirect_origin}/reset-password`
      : undefined;

    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      data.email,
      {
        data: { full_name: data.full_name },
        redirectTo,
      }
    );

    if (authError) throw authError;


    // 4. Update profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        role: data.role,
        setor: data.setor,
        secretaria: data.secretaria,
        full_name: data.full_name
      })
      .eq('id', authUser.user.id);

    if (profileError) throw profileError;

    // 5. Log activity
    await supabaseAdmin.from('audit_logs').insert({
      action: "USER_CREATED",
      tabela: "profiles",
      registro_id: authUser.user.id,
      user_name: callerProfile.full_name,
      metadata: { invited_email: data.email, role: data.role }
    });

    return { success: true, id: authUser.user.id };
  });

export const updateUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateUserSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const callerProfile = await assertCallerIsAdmin(supabaseAdmin, context.userId);
    const { id, ...updates } = data;

    // Only a master can grant the master role
    if (updates.role === "master" && callerProfile.role !== "master") {
      throw new Error("Apenas o Master pode atribuir o perfil Master");
    }

    // Read target to protect the master account from admins
    const { data: targetProfile } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", id)
      .single();

    if (targetProfile?.role === "master" && callerProfile.role !== "master") {
      throw new Error("Apenas o Master pode editar outro usuário Master");
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update(updates)
      .eq("id", id);

    if (error) throw error;

    await supabaseAdmin.from("audit_logs").insert({
      action: "USER_UPDATED",
      tabela: "profiles",
      registro_id: id,
      user_name: callerProfile.full_name,
      metadata: { ...updates },
    });

    return { success: true };
  });

export const updateSelfProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => updateSelfSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update(data)
      .eq("id", context.userId);

    if (error) throw error;

    return { success: true };
  });

export const toggleUserStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => toggleStatusSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const callerProfile = await assertCallerIsAdmin(supabaseAdmin, context.userId);

    const { data: targetProfile } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", data.id)
      .single();

    if (targetProfile?.role === "master") {
      throw new Error("O usuário Master não pode ser desativado");
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ is_active: data.is_active })
      .eq("id", data.id);

    if (error) throw error;

    await supabaseAdmin.from("audit_logs").insert({
      action: data.is_active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      tabela: "profiles",
      registro_id: data.id,
      user_name: callerProfile.full_name,
    });

    return { success: true };
  });