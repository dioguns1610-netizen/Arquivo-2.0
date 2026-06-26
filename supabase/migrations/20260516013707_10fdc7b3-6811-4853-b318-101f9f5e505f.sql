-- Rename data_abertura to data_empenho
ALTER TABLE public.processos RENAME COLUMN data_abertura TO data_empenho;

-- Change numero_empenho to text[]
-- First, cast existing data if any (though it's empty)
ALTER TABLE public.processos 
ALTER COLUMN numero_empenho TYPE text[] 
USING CASE 
    WHEN numero_empenho IS NULL THEN NULL 
    ELSE ARRAY[numero_empenho] 
END;