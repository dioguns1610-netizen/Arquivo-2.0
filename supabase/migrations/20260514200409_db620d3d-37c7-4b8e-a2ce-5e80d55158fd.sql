CREATE OR REPLACE FUNCTION public.get_processes_with_documents_count(start_date text DEFAULT NULL)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  count_val bigint;
BEGIN
  SELECT count(DISTINCT processo_id)
  INTO count_val
  FROM public.documentos d
  JOIN public.processos p ON p.id = d.processo_id
  WHERE p.deleted_at IS NULL
    AND (start_date IS NULL OR d.created_at >= start_date::timestamptz);
    
  RETURN count_val;
END;
$$;

-- Grant access to authenticated users
GRANT EXECUTE ON FUNCTION public.get_processes_with_documents_count(text) TO authenticated;
