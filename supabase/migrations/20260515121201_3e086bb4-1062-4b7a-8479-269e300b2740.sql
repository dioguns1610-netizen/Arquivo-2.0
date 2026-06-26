-- Disable RLS for all tables in public schema
DO $$ 
DECLARE 
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' DISABLE ROW LEVEL SECURITY;';
    END LOOP;
END $$;

-- Delete the master user from profiles
DELETE FROM public.profiles WHERE email = 'master@sistema.com';

-- Delete the master user from auth.users (requires caution, but this is a dev/requested task)
-- Note: auth.users deletion should ideally be done through Supabase Auth API, 
-- but in a migration we can try to do it directly if we have permissions.
DELETE FROM auth.users WHERE email = 'master@sistema.com';
