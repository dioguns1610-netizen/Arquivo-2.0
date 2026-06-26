import { supabase } from "@/integrations/supabase/client";

export type UserRole = 'master' | 'admin' | 'arquivista' | 'protocolo' | 'auditor' | 'consulta';

export interface Permissions {
  canViewDashboard: boolean;
  canManageFiles: boolean;
  canManageProcesses: boolean;
  canCreateProcess: boolean;
  canManageMovements: boolean;
  canDigitalize: boolean;
  canManageUsers: boolean;
  canViewAudit: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canCreateFileLocation: boolean;
  canManageEntities: boolean;
  canExportData: boolean;
  canUseQuickActions: boolean;
}

export const getPermissions = (role: UserRole | undefined): Permissions => {
  const isMaster = role === 'master';
  const isAdmin = role === 'admin' || isMaster;
  const isProtocoloOnly = role === 'protocolo';

  return {
    canViewDashboard: true,
    canManageFiles: !isProtocoloOnly,
    canManageProcesses: !isProtocoloOnly,
    canCreateProcess: (isAdmin || role === 'arquivista') && !isProtocoloOnly,
    canManageMovements: isAdmin || role === 'protocolo',
    canDigitalize: !isProtocoloOnly,
    canManageUsers: isAdmin,
    canViewAudit: isMaster || isAdmin || role === 'auditor',
    canViewReports: role !== 'consulta',
    canManageSettings: isAdmin,
    canCreateFileLocation: (isAdmin || role === 'arquivista') && !isProtocoloOnly,
    canManageEntities: (isAdmin || role === 'arquivista') && !isProtocoloOnly,
    canExportData: role !== 'consulta',
    canUseQuickActions: role !== 'consulta',
  };
};

export interface LogActionProfile {
  full_name?: string | null;
  role?: string | null;
  setor?: string | null;
  secretaria?: string | null;
}

export const logAction = async (params: {
  action: string;
  tabela?: string;
  registro_id?: string;
  valor_anterior?: unknown;
  valor_novo?: unknown;
  justificativa?: string;
  metadata?: unknown;
  // Dados opcionais do perfil para evitar N+1 queries
  _profile?: LogActionProfile;
  _userId?: string;
  _userEmail?: string;
}) => {
  try {
    const { _profile, _userId, _userEmail, ...logParams } = params;

    let userId = _userId;
    let userEmail = _userEmail;
    let profile: LogActionProfile | null = _profile ?? null;

    // Só busca sessão se os dados não foram passados pelo chamador
    if (!userId) {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.user) return;
      userId = session.user.id;
      userEmail = session.user.email;
    }

    // Só busca perfil se não foi passado pelo chamador
    if (!profile) {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, role, setor, secretaria')
        .eq('id', userId)
        .maybeSingle();
      profile = data;
    }

    await supabase.from('audit_logs').insert({
      action: logParams.action,
      tabela: logParams.tabela,
      registro_id: logParams.registro_id,
      valor_anterior: logParams.valor_anterior ? JSON.stringify(logParams.valor_anterior) : null,
      valor_novo: logParams.valor_novo ? JSON.stringify(logParams.valor_novo) : null,
      justificativa: logParams.justificativa,
      metadata: logParams.metadata,
      user_id: userId,
      user_name: profile?.full_name ?? userEmail,
      email: userEmail,
      perfil: profile?.role,
      setor: profile?.setor,
      secretaria: profile?.secretaria,
    });
  } catch (err) {
    console.error('Error logging action:', err);
  }
};

export const logSessionStart = async (userId: string) => {
  try {
    // IP fetch com timeout de 3s e fallback silencioso
    const ip = await Promise.race([
      fetch("https://api.ipify.org?format=json").then(r => r.json()).then(d => d.ip as string),
      new Promise<string>(resolve => setTimeout(() => resolve("unknown"), 3000)),
    ]).catch(() => "unknown");

    await supabase.from('user_sessions').insert({
      user_id: userId,
      ip_address: ip,
      login_at: new Date().toISOString(),
    });

    await logAction({ action: 'LOGIN', metadata: { ip } });
  } catch (err) {
    console.error('Error logging session:', err);
  }
};

export const logSessionEnd = async (userId: string) => {
  try {
    const { data: session } = await supabase
      .from('user_sessions')
      .select('id')
      .eq('user_id', userId)
      .is('logout_at', null)
      .order('login_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (session) {
      await supabase
        .from('user_sessions')
        .update({ logout_at: new Date().toISOString() })
        .eq('id', session.id);
    }

    await logAction({ action: 'LOGOUT' });
  } catch (err) {
    console.error('Error logging session end:', err);
  }
};
