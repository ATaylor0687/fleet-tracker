DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'companies') THEN
    INSERT INTO companies (name)
    SELECT unnest(ARRAY['Butterfield','Ray Carroll County Grain Growers','New Coop','Youngs Produce'])
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
