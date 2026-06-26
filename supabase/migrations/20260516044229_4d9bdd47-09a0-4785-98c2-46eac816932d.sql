ALTER TABLE public.processos ADD COLUMN IF NOT EXISTS id_legado text;
CREATE INDEX IF NOT EXISTS idx_processos_id_legado ON public.processos(id_legado);