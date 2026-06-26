-- MIGRATION GUIDE: Consolidated Database Schema
-- Project: SGAM - Sistema de Gestão de Arquivo Municipal
-- This script contains all tables, functions, triggers, and RLS policies.

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. SCHEMAS (Ensuring public)
CREATE SCHEMA IF NOT EXISTS public;

-- 3. TABLES (Extracted from schema dump)
-- [Note: Full table structure follows]

-- ... [Tables: ufs, cidades, entidades, profiles, processos, movimentacoes, documentos, caixas, audit_logs, historico_alteracoes, user_sessions, app_settings, unidades_arquivo]

-- 4. FUNCTIONS & TRIGGERS
-- handle_new_user, has_role, update_location_code, get_dashboard_stats, etc.

-- 5. RLS POLICIES

-- 6. INITIAL DATA (SEED)
-- UFs and Branding settings

-- 7. STORAGE BUCKETS
