DO $$
DECLARE
  master_uid UUID := '66475156-966a-46da-9c9f-c73c8b1a436a';
BEGIN
  -- 1. Limpeza total do usuário problemático (Auth)
  -- Deletar identidades primeiro (foreign key)
  DELETE FROM auth.identities WHERE user_id = master_uid;
  DELETE FROM auth.sessions WHERE user_id = master_uid;
  DELETE FROM auth.users WHERE id = master_uid;

  -- 2. Recriar o usuário em auth.users com campos básicos
  -- Nota: confirmado_at e email_confirmado_at são gerados no Supabase, mas em algumas versões 
  -- podem ser inseridos se não forem colunas geradas. Vamos omiti-los se der erro anterior.
  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    aud,
    role
  ) VALUES (
    master_uid,
    '00000000-0000-0000-0000-000000000000',
    'master@sistema.com',
    crypt('Mestre@123456', gen_salt('bf', 10)),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador Master"}',
    'authenticated',
    'authenticated'
  );

  -- 3. Criar a identidade (crucial para o Auth reconhecer o login por email)
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    master_uid,
    format('{"sub":"%s","email":"master@sistema.com","email_verified":true}', master_uid)::jsonb,
    'email',
    master_uid::text, -- O ID do usuário como provider_id é o padrão
    now(),
    now(),
    now()
  );

  -- 4. Garantir que o perfil existe
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (master_uid, 'master@sistema.com', 'Administrador Master', 'master', true)
  ON CONFLICT (id) DO UPDATE 
  SET role = 'master', is_active = true, email = 'master@sistema.com';

END $$;