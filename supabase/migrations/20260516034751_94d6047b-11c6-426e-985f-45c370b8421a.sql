-- Create unidades_arquivo table
CREATE TABLE IF NOT EXISTS public.unidades_arquivo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome TEXT NOT NULL UNIQUE,
    descricao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.unidades_arquivo ENABLE ROW LEVEL SECURITY;

-- Policies
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_select_all') THEN
        CREATE POLICY "unidades_arquivo_select_all" ON public.unidades_arquivo FOR SELECT TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_insert_all') THEN
        CREATE POLICY "unidades_arquivo_insert_all" ON public.unidades_arquivo FOR INSERT TO authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_update_all') THEN
        CREATE POLICY "unidades_arquivo_update_all" ON public.unidades_arquivo FOR UPDATE TO authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'unidades_arquivo' AND policyname = 'unidades_arquivo_delete_all') THEN
        CREATE POLICY "unidades_arquivo_delete_all" ON public.unidades_arquivo FOR DELETE TO authenticated USING (true);
    END IF;
END $$;

-- Add unidade_id to caixas
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'caixas' AND column_name = 'unidade_id') THEN
        ALTER TABLE public.caixas ADD COLUMN unidade_id UUID REFERENCES public.unidades_arquivo(id);
    END IF;
END $$;

-- Add unidade_id to processos
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'processos' AND column_name = 'unidade_id') THEN
        ALTER TABLE public.processos ADD COLUMN unidade_id UUID REFERENCES public.unidades_arquivo(id);
    END IF;
END $$;

-- Insert default unit if it doesn't exist
INSERT INTO public.unidades_arquivo (nome) 
SELECT 'Arquivo Geral' 
WHERE NOT EXISTS (SELECT 1 FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral');

-- Update existing records to default unit
UPDATE public.caixas SET unidade_id = (SELECT id FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral') WHERE unidade_id IS NULL;
UPDATE public.processos SET unidade_id = (SELECT id FROM public.unidades_arquivo WHERE nome = 'Arquivo Geral') WHERE unidade_id IS NULL;

-- Update get_arquivo_hierarchy function
DROP FUNCTION IF EXISTS public.get_arquivo_hierarchy();

CREATE OR REPLACE FUNCTION public.get_arquivo_hierarchy()
RETURNS TABLE (
    unidade_id UUID,
    unidade_nome TEXT,
    sala_galpao TEXT,
    fileira TEXT,
    estante TEXT,
    prateleira TEXT,
    caixa TEXT,
    processos_count BIGINT
) LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as unidade_id,
        u.nome as unidade_nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa,
        COUNT(p.id) as processos_count
    FROM processos p
    LEFT JOIN unidades_arquivo u ON p.unidade_id = u.id
    WHERE p.deleted_at IS NULL
    GROUP BY 
        u.id,
        u.nome,
        p.sala_galpao,
        p.fileira,
        p.estante,
        p.prateleira,
        p.caixa
    ORDER BY 
        u.nome NULLS LAST,
        p.sala_galpao NULLS LAST,
        p.fileira NULLS LAST,
        p.estante NULLS LAST,
        p.prateleira NULLS LAST,
        p.caixa NULLS LAST;
END;
$$;
