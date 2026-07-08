-- Verify tables and seed data
DO $$
DECLARE
  tbl_count integer;
  co_count integer;
BEGIN
  SELECT COUNT(*) INTO tbl_count FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  SELECT COUNT(*) INTO co_count FROM companies;
  RAISE NOTICE 'Tables: %, Companies: %', tbl_count, co_count;
END $$;
