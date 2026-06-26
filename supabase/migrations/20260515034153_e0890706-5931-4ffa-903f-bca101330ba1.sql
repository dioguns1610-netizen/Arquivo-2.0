DO $$
DECLARE
  master_uid UUID;
BEGIN
  SELECT id INTO master_uid
  FROM auth.users
  WHERE email = 'master@sistema.com'
  LIMIT 1;

  IF master_uid IS NULL THEN
    master_uid := gen_random_uuid();

    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, is_super_admin,
      created_at, updated_at, last_sign_in_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      master_uid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'master@sistema.com',
      '$2b$10$FrYvx1vBHCIqopxkXV/JMOtLolklIfvD85WKcqfuwBPnMxqNiTzJW',
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Administrador Master"}'::jsonb,
      false,
      NOW(), NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      master_uid,
      'master@sistema.com',
      jsonb_build_object(
        'sub', master_uid::text,
        'email', 'master@sistema.com',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      NOW(), NOW(), NOW()
    );
  END IF;

  INSERT INTO public.profiles (
    id, full_name, email, role, is_active, created_at, updated_at
  ) VALUES (
    master_uid,
    'Administrador Master',
    'master@sistema.com',
    'master',
    true,
    NOW(), NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    role       = 'master',
    is_active  = true,
    full_name  = COALESCE(NULLIF(profiles.full_name, ''), 'Administrador Master'),
    updated_at = NOW();
END;
$$;