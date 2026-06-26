export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: Json
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          email: string | null
          id: string
          justificativa: string | null
          metadata: Json | null
          perfil: string | null
          registro_id: string | null
          secretaria: string | null
          setor: string | null
          tabela: string | null
          user_id: string | null
          user_name: string | null
          valor_anterior: string | null
          valor_novo: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          email?: string | null
          id?: string
          justificativa?: string | null
          metadata?: Json | null
          perfil?: string | null
          registro_id?: string | null
          secretaria?: string | null
          setor?: string | null
          tabela?: string | null
          user_id?: string | null
          user_name?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          email?: string | null
          id?: string
          justificativa?: string | null
          metadata?: Json | null
          perfil?: string | null
          registro_id?: string | null
          secretaria?: string | null
          setor?: string | null
          tabela?: string | null
          user_id?: string | null
          user_name?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Relationships: []
      }
      caixas: {
        Row: {
          codigo: string
          created_at: string | null
          descricao: string | null
          estante: string | null
          fileira: string | null
          id: string
          prateleira: string | null
          sala_galpao: string | null
          setor_arquivo: string | null
          unidade_id: string | null
        }
        Insert: {
          codigo: string
          created_at?: string | null
          descricao?: string | null
          estante?: string | null
          fileira?: string | null
          id?: string
          prateleira?: string | null
          sala_galpao?: string | null
          setor_arquivo?: string | null
          unidade_id?: string | null
        }
        Update: {
          codigo?: string
          created_at?: string | null
          descricao?: string | null
          estante?: string | null
          fileira?: string | null
          id?: string
          prateleira?: string | null
          sala_galpao?: string | null
          setor_arquivo?: string | null
          unidade_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "caixas_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades_arquivo"
            referencedColumns: ["id"]
          },
        ]
      }
      cidades: {
        Row: {
          id: string
          nome: string
          uf_sigla: string | null
        }
        Insert: {
          id?: string
          nome: string
          uf_sigla?: string | null
        }
        Update: {
          id?: string
          nome?: string
          uf_sigla?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cidades_uf_sigla_fkey"
            columns: ["uf_sigla"]
            isOneToOne: false
            referencedRelation: "ufs"
            referencedColumns: ["sigla"]
          },
        ]
      }
      documentos: {
        Row: {
          created_at: string | null
          id: string
          mime_type: string | null
          nome: string
          processo_id: string
          tamanho_bytes: number | null
          tipo_documental: string | null
          uploaded_by: string | null
          url: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          mime_type?: string | null
          nome: string
          processo_id: string
          tamanho_bytes?: number | null
          tipo_documental?: string | null
          uploaded_by?: string | null
          url: string
        }
        Update: {
          created_at?: string | null
          id?: string
          mime_type?: string | null
          nome?: string
          processo_id?: string
          tamanho_bytes?: number | null
          tipo_documental?: string | null
          uploaded_by?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entidades: {
        Row: {
          cidade: string | null
          created_at: string | null
          documento: string | null
          email: string | null
          id: string
          nome_razao_social: string
          telefone: string | null
          tipo: string | null
          uf: string | null
          updated_at: string | null
        }
        Insert: {
          cidade?: string | null
          created_at?: string | null
          documento?: string | null
          email?: string | null
          id?: string
          nome_razao_social: string
          telefone?: string | null
          tipo?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Update: {
          cidade?: string | null
          created_at?: string | null
          documento?: string | null
          email?: string | null
          id?: string
          nome_razao_social?: string
          telefone?: string | null
          tipo?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      historico_alteracoes: {
        Row: {
          campo: string
          created_at: string | null
          id: string
          justificativa: string | null
          processo_id: string | null
          user_id: string | null
          user_name: string | null
          valor_anterior: string | null
          valor_novo: string | null
        }
        Insert: {
          campo: string
          created_at?: string | null
          id?: string
          justificativa?: string | null
          processo_id?: string | null
          user_id?: string | null
          user_name?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Update: {
          campo?: string
          created_at?: string | null
          id?: string
          justificativa?: string | null
          processo_id?: string | null
          user_id?: string | null
          user_name?: string | null
          valor_anterior?: string | null
          valor_novo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "historico_alteracoes_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_alteracoes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes: {
        Row: {
          created_at: string | null
          data_devolucao: string | null
          data_prevista_devolucao: string | null
          data_retirada: string | null
          id: string
          observacao: string | null
          observacao_devolucao: string | null
          processo_id: string
          registrado_por_devolucao: string | null
          registrado_por_retirada: string | null
          secretaria_solicitante: string | null
          servidor_devolveu: string | null
          servidor_retirou: string | null
          status: string | null
          tipo_movimentacao: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          data_devolucao?: string | null
          data_prevista_devolucao?: string | null
          data_retirada?: string | null
          id?: string
          observacao?: string | null
          observacao_devolucao?: string | null
          processo_id: string
          registrado_por_devolucao?: string | null
          registrado_por_retirada?: string | null
          secretaria_solicitante?: string | null
          servidor_devolveu?: string | null
          servidor_retirou?: string | null
          status?: string | null
          tipo_movimentacao: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_devolucao?: string | null
          data_prevista_devolucao?: string | null
          data_retirada?: string | null
          id?: string
          observacao?: string | null
          observacao_devolucao?: string | null
          processo_id?: string
          registrado_por_devolucao?: string | null
          registrado_por_retirada?: string | null
          secretaria_solicitante?: string | null
          servidor_devolveu?: string | null
          servidor_retirou?: string | null
          status?: string | null
          tipo_movimentacao?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_processo_id_fkey"
            columns: ["processo_id"]
            isOneToOne: false
            referencedRelation: "processos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_registrado_por_devolucao_fkey"
            columns: ["registrado_por_devolucao"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_registrado_por_retirada_fkey"
            columns: ["registrado_por_retirada"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      processos: {
        Row: {
          ano: number
          assunto: string | null
          caixa: string | null
          codigo_localizacao_auto: string | null
          created_at: string | null
          created_by: string | null
          data_contrato: string | null
          data_empenho: string | null
          deleted_at: string | null
          descricao: string | null
          entidade_id: string | null
          estante: string | null
          fileira: string | null
          fonte_recurso: string | null
          id: string
          id_arquivo: string | null
          id_legado: string | null
          numero_contrato: string | null
          numero_empenho: string[] | null
          numero_processo: string
          pasta: string | null
          prateleira: string | null
          responsavel: string | null
          sala_galpao: string | null
          secretaria_empenho: string | null
          setor_arquivo: string | null
          status: string | null
          status_arquivo_fisico: string | null
          tipo_processo: string | null
          unidade_id: string | null
          updated_at: string | null
          valor_estimado: number | null
          volume: string | null
        }
        Insert: {
          ano: number
          assunto?: string | null
          caixa?: string | null
          codigo_localizacao_auto?: string | null
          created_at?: string | null
          created_by?: string | null
          data_contrato?: string | null
          data_empenho?: string | null
          deleted_at?: string | null
          descricao?: string | null
          entidade_id?: string | null
          estante?: string | null
          fileira?: string | null
          fonte_recurso?: string | null
          id?: string
          id_arquivo?: string | null
          id_legado?: string | null
          numero_contrato?: string | null
          numero_empenho?: string[] | null
          numero_processo: string
          pasta?: string | null
          prateleira?: string | null
          responsavel?: string | null
          sala_galpao?: string | null
          secretaria_empenho?: string | null
          setor_arquivo?: string | null
          status?: string | null
          status_arquivo_fisico?: string | null
          tipo_processo?: string | null
          unidade_id?: string | null
          updated_at?: string | null
          valor_estimado?: number | null
          volume?: string | null
        }
        Update: {
          ano?: number
          assunto?: string | null
          caixa?: string | null
          codigo_localizacao_auto?: string | null
          created_at?: string | null
          created_by?: string | null
          data_contrato?: string | null
          data_empenho?: string | null
          deleted_at?: string | null
          descricao?: string | null
          entidade_id?: string | null
          estante?: string | null
          fileira?: string | null
          fonte_recurso?: string | null
          id?: string
          id_arquivo?: string | null
          id_legado?: string | null
          numero_contrato?: string | null
          numero_empenho?: string[] | null
          numero_processo?: string
          pasta?: string | null
          prateleira?: string | null
          responsavel?: string | null
          sala_galpao?: string | null
          secretaria_empenho?: string | null
          setor_arquivo?: string | null
          status?: string | null
          status_arquivo_fisico?: string | null
          tipo_processo?: string | null
          unidade_id?: string | null
          updated_at?: string | null
          valor_estimado?: number | null
          volume?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "processos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processos_entidade_id_fkey"
            columns: ["entidade_id"]
            isOneToOne: false
            referencedRelation: "entidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "processos_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "unidades_arquivo"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          is_active: boolean | null
          role: string | null
          secretaria: string | null
          setor: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean | null
          role?: string | null
          secretaria?: string | null
          setor?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean | null
          role?: string | null
          secretaria?: string | null
          setor?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      ufs: {
        Row: {
          nome: string
          sigla: string
        }
        Insert: {
          nome: string
          sigla: string
        }
        Update: {
          nome?: string
          sigla?: string
        }
        Relationships: []
      }
      unidades_arquivo: {
        Row: {
          created_at: string | null
          descricao: string | null
          id: string
          nome: string
        }
        Insert: {
          created_at?: string | null
          descricao?: string | null
          id?: string
          nome: string
        }
        Update: {
          created_at?: string | null
          descricao?: string | null
          id?: string
          nome?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          id: string
          ip_address: string | null
          login_at: string | null
          logout_at: string | null
          user_id: string | null
        }
        Insert: {
          id?: string
          ip_address?: string | null
          login_at?: string | null
          logout_at?: string | null
          user_id?: string | null
        }
        Update: {
          id?: string
          ip_address?: string | null
          login_at?: string | null
          logout_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_arquivo_hierarchy: {
        Args: never
        Returns: {
          caixa: string
          estante: string
          fileira: string
          prateleira: string
          processos_count: number
          sala_galpao: string
          setor_arquivo: string
        }[]
      }
      get_dashboard_stats: { Args: { p_periodo_dias?: number }; Returns: Json }
      get_digitalizacao_pendentes: {
        Args: { p_limit?: number; p_search?: string }
        Returns: {
          ano: number
          assunto: string | null
          caixa: string | null
          codigo_localizacao_auto: string | null
          created_at: string | null
          created_by: string | null
          data_contrato: string | null
          data_empenho: string | null
          deleted_at: string | null
          descricao: string | null
          entidade_id: string | null
          estante: string | null
          fileira: string | null
          fonte_recurso: string | null
          id: string
          id_arquivo: string | null
          id_legado: string | null
          numero_contrato: string | null
          numero_empenho: string[] | null
          numero_processo: string
          pasta: string | null
          prateleira: string | null
          responsavel: string | null
          sala_galpao: string | null
          secretaria_empenho: string | null
          setor_arquivo: string | null
          status: string | null
          status_arquivo_fisico: string | null
          tipo_processo: string | null
          unidade_id: string | null
          updated_at: string | null
          valor_estimado: number | null
          volume: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "processos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_movimentacoes_search: {
        Args: { p_search: string }
        Returns: {
          created_at: string
          data_devolucao: string
          data_movimentacao: string
          data_prevista_devolucao: string
          id: string
          observacoes: string
          processo_id: string
          processo_json: Json
          registrado_por_devolucao: string
          registrado_por_devolucao_perfil_json: Json
          registrado_por_retirada: string
          registrado_por_retirada_perfil_json: Json
          secretaria_solicitante: string
          servidor_retirou: string
          status: string
          tipo_movimentacao: string
          total_count: number
          updated_at: string
        }[]
      }
      get_processes_with_documents_count: {
        Args: { start_date?: string }
        Returns: number
      }
      get_processos_sem_anexos: {
        Args: {
          p_caixa?: string
          p_data_fim?: string
          p_data_inicio?: string
          p_entidade_id?: string
          p_fileira?: string
          p_page?: number
          p_page_size?: number
          p_sala_galpao?: string
          p_search?: string
          p_secretaria_empenho?: string
          p_setor_arquivo?: string
          p_status?: string
          p_status_arquivo_fisico?: string
        }
        Returns: Json
      }
      has_role: { Args: { target_roles: string[] }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
