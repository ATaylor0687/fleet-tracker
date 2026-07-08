-- Add company_id and display_name to user_profiles first
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS company_id uuid,
  ADD COLUMN IF NOT EXISTS display_name text;

ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS company_id uuid,
  ADD COLUMN IF NOT EXISTS subcategory text;

-- Companies table
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE DEFAULT upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz DEFAULT now()
);

-- FK constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_user_profiles_company'
  ) THEN
    ALTER TABLE user_profiles ADD CONSTRAINT fk_user_profiles_company
      FOREIGN KEY (company_id) REFERENCES companies(id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_locations_company'
  ) THEN
    ALTER TABLE locations ADD CONSTRAINT fk_locations_company
      FOREIGN KEY (company_id) REFERENCES companies(id);
  END IF;
END $$;

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone_read_companies" ON companies FOR SELECT
  TO anon, authenticated USING (true);

CREATE POLICY "admin_update_company" ON companies FOR UPDATE
  TO authenticated
  USING (id = (SELECT company_id FROM user_profiles WHERE user_profiles.id = auth.uid()) AND is_admin());

CREATE OR REPLACE FUNCTION user_company_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT company_id FROM user_profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION find_company_by_code(p_code text)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT id, name FROM companies WHERE code = upper(trim(p_code));
$$;

CREATE OR REPLACE FUNCTION check_admin_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  admin_count integer;
BEGIN
  IF NEW.role = 'admin' AND NEW.company_id IS NOT NULL AND
     (OLD IS NULL OR OLD.role != 'admin') THEN
    SELECT COUNT(*) INTO admin_count
    FROM user_profiles
    WHERE company_id = NEW.company_id AND role = 'admin' AND id != NEW.id;
    IF admin_count >= 5 THEN
      RAISE EXCEPTION 'Maximum of 5 admins allowed per company';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_admin_limit ON user_profiles;
CREATE TRIGGER enforce_admin_limit
  BEFORE INSERT OR UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION check_admin_limit();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_company_id uuid;
  v_action text;
  v_role text := 'user';
BEGIN
  v_action := NEW.raw_user_meta_data->>'action';

  IF v_action = 'create_company' THEN
    INSERT INTO public.companies (name)
    VALUES (NEW.raw_user_meta_data->>'company_name')
    RETURNING id INTO v_company_id;
    v_role := 'admin';
  ELSIF v_action = 'join_company' THEN
    v_company_id := (NEW.raw_user_meta_data->>'company_id')::uuid;
  END IF;

  INSERT INTO public.user_profiles (id, email, role, company_id, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    v_role,
    v_company_id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
      split_part(NEW.email, '@', 1)
    )
  )
  ON CONFLICT (id) DO UPDATE
    SET company_id    = EXCLUDED.company_id,
        display_name  = EXCLUDED.display_name,
        role          = EXCLUDED.role;

  RETURN NEW;
END;
$$;
