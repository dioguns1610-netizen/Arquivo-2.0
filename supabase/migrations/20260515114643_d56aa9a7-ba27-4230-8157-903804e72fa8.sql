DO $$
DECLARE
  master_uid UUID := '66475156-966a-46da-9c9f-c73c8b1a436a';
BEGIN
  -- Limpeza
  DELETE FROM auth.identities WHERE user_id = master_uid;
  DELETE FROM auth.users WHERE id = master_uid;

  -- Inserção omitindo 'confirmed_at' (coluna gerada)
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
    crypt('Mestre@123456', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador Master"}',
    'authenticated',
    'authenticated'
  );

  -- Identidade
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
    master_uid::text,
    now(),
    now(),
    now()
  );

  -- Perfil
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (master_uid, 'master@sistema.com', 'Administrador Master', 'master', true)
  ON CONFLICT (id) DO UPDATE 
  SET role = 'master', is_active = true, email = 'master@sistema.com';

END $$;