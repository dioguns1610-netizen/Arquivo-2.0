-- Ensure unique processes by number and year
CREATE UNIQUE INDEX IF NOT EXISTS idx_processos_numero_ano ON public.processos (numero_processo, ano);

-- Function to update location code automatically
CREATE OR REPLACE FUNCTION public.update_location_code()
RETURNS TRIGGER AS $$
BEGIN
  NEW.codigo_localizacao_auto = CONCAT_WS('-', 
    NULLIF(TRIM(NEW.sala_galpao), ''),
    NULLIF(TRIM(NEW.fileira), ''),
    NULLIF(TRIM(NEW.estante), ''),
    NULLIF(TRIM(NEW.prateleira), ''),
    NULLIF(TRIM(NEW.caixa), '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for location code
CREATE OR REPLACE TRIGGER trg_update_location_code
BEFORE INSERT OR UPDATE ON public.processos
FOR EACH ROW
EXECUTE FUNCTION public.update_location_code();
