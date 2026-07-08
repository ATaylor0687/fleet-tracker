-- Update handle_new_user to:
-- 1. Auto-assign user to their selected location_id (if provided in metadata)
-- 2. Add the two new public signup RPC functions

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_company_id uuid;
  v_action text;
  v_role text := 'user';
  v_location_id uuid;
BEGIN
  v_action := NEW.raw_user_meta_data->>'action';

  IF v_action = 'create_company' THEN
    INSERT INTO public.companies (name)
    VALUES (NEW.raw_user_meta_data->>'company_name')
    RETURNING id INTO v_company_id;
    v_role := 'admin';
  ELSIF v_action = 'join_company' THEN
    v_company_id := NULLIF(trim(NEW.raw_user_meta_data->>'company_id'), '')::uuid;
    v_location_id := NULLIF(trim(NEW.raw_user_meta_data->>'location_id'), '')::uuid;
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
    SET company_id   = EXCLUDED.company_id,
        display_name = EXCLUDED.display_name,
        role         = EXCLUDED.role;

  -- Auto-assign to location if provided
  IF v_location_id IS NOT NULL THEN
    INSERT INTO public.user_location_assignments (user_id, location_id)
    VALUES (NEW.id, v_location_id)
    ON CONFLICT (user_id, location_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
