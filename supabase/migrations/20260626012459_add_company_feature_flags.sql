/*
# Add Feature Flags to Companies

## Summary
Adds four boolean feature flag columns to the `companies` table so that a super admin
can tailor which IronTrack modules each customer company has access to.

## Changes to Existing Tables

### companies
- `feature_powered_trucks` (boolean, NOT NULL, default false) — enables the Powered Trucks / IronTrack 360 module
- `feature_inventory` (boolean, NOT NULL, default false) — enables the Inventory and Master Inventory module
- `feature_qr_codes` (boolean, NOT NULL, default false) — enables QR code generation and the QR lookup tool
- `feature_safety_checks` (boolean, NOT NULL, default false) — enables Equipment Safety Checklists

## Notes
- All flags default to false so existing companies are unaffected until explicitly configured.
- Equipment management is always available (standard) and requires no flag.
- "IronTrack 360" is the designation when all four flags are enabled for a company.
- Update is performed with IF NOT EXISTS guards so this migration is idempotent.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'companies' AND column_name = 'feature_powered_trucks'
  ) THEN
    ALTER TABLE companies ADD COLUMN feature_powered_trucks boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'companies' AND column_name = 'feature_inventory'
  ) THEN
    ALTER TABLE companies ADD COLUMN feature_inventory boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'companies' AND column_name = 'feature_qr_codes'
  ) THEN
    ALTER TABLE companies ADD COLUMN feature_qr_codes boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'companies' AND column_name = 'feature_safety_checks'
  ) THEN
    ALTER TABLE companies ADD COLUMN feature_safety_checks boolean NOT NULL DEFAULT false;
  END IF;
END $$;
