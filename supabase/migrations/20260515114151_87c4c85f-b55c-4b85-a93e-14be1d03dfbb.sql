-- Garantir extensão pgcrypto
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Atualizar a senha do master usando crypt() com bcrypt
UPDATE auth.users 
SET 
  encrypted_password = crypt('Mestre@123456', gen_salt('bf')),
  email_confirmed_at = COALESCE(email_confirmed_at, now()),
  updated_at = now()
WHERE email = 'master@sistema.com';

-- Garantir que existe entrada em auth.identities (necessário para login email/senha)
INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT 
  gen_random_uuid(),
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email',
  u.id::text,
  now(),
  now(),
  now()
FROM auth.users u
WHERE u.email = 'master@sistema.com'
  AND NOT EXISTS (
    SELECT 1 FROM auth.identities i 
    WHERE i.user_id = u.id AND i.provider = 'email'
  );