-- Function to count processes with at least one document
CREATE OR REPLACE FUNCTION public.get_processes_with_documents_count(start_date text DEFAULT NULL)
RETURNS bigint AS $$
DECLARE
  result bigint;
BEGIN
  SELECT count(DISTINCT processo_id) INTO result
  FROM public.documentos d
  JOIN public.processos p ON p.id = d.processo_id
  WHERE p.deleted_at IS NULL
  AND (start_date IS NULL OR d.created_at >= start_date::timestamptz);
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Set search path for security
ALTER FUNCTION public.get_processes_with_documents_count(text) SET search_path = public;

-- Revoke execution from public
REVOKE EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;