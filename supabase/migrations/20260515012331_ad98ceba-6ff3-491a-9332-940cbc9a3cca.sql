-- Garantir que o perfil master existe e está correto
INSERT INTO public.profiles (id, full_name, email, role, is_active)
SELECT 
  au.id,
  'Administrador Master',
  'master@sistema.com',
  'master',
  true
FROM auth.users au
WHERE au.email = 'master@sistema.com'
ON CONFLICT (id) DO UPDATE SET
  role = 'master',
  is_active = true,
  full_name = COALESCE(profiles.full_name, 'Administrador Master'),
  updated_at = now();

-- Tornar a criação automática de perfil idempotente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    CASE 
      WHEN NEW.email = 'master@sistema.com' THEN 'master'
      ELSE 'consulta'
    END,
    true
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;