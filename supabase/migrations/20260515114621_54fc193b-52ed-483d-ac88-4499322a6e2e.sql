-- Garantir que a extensão pgcrypto está disponível
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Atualizar a senha do usuário master com um hash MD5 (se o Supabase aceitar) 
-- ou um hash bcrypt padrão gerado pelo pgcrypto.
-- Testaremos o formato mais comum.
UPDATE auth.users
SET encrypted_password = crypt('Mestre@123456', gen_salt('bf'))
WHERE email = 'master@sistema.com';

-- Garantir que não há bloqueio por tentativas (se houver essa coluna)
UPDATE auth.users
SET banned_until = NULL
WHERE email = 'master@sistema.com';