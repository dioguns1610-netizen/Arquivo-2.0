-- Enable RLS for all tables if not enabled
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' ENABLE ROW LEVEL SECURITY;';
    END LOOP;
END $$;

-- Create an index to speed up duplicate checks by process number and year
CREATE INDEX IF NOT EXISTS idx_processos_numero_ano ON public.processos (numero_processo, ano);

-- Add 'SECRETARIA / FONT. RECURSO' to app_settings as a mapping configuration
-- This will be used by the frontend import logic
INSERT INTO public.app_settings (key, value)
VALUES ('import_mapping', '{"SECRETARIA / FONT. RECURSO": "secretaria_empenho", "PROCESSO": "numero_processo", "ANO": "ano"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
