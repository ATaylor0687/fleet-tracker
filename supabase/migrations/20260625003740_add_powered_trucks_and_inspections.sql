-- Powered trucks and daily pre-use inspection system

CREATE TABLE IF NOT EXISTS powered_trucks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id     uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  company_id      uuid REFERENCES companies(id) ON DELETE SET NULL,
  name            text NOT NULL,
  truck_type      text NOT NULL CHECK (truck_type IN ('forklift', 'wheel_loader', 'skid_steer')),
  make            text,
  model           text,
  serial_number   text,
  year            integer,
  qr_code_data    text NOT NULL DEFAULT ('TRK-' || gen_random_uuid()::text),
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE powered_trucks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_powered_trucks" ON powered_trucks FOR SELECT
  TO authenticated
  USING (
    location_id IN (
      SELECT l.id FROM locations l
      WHERE l.company_id = (
        SELECT p.company_id FROM user_profiles p WHERE p.id = auth.uid()
      )
      UNION
      SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
    )
  );

CREATE POLICY "insert_powered_trucks" ON powered_trucks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "update_powered_trucks" ON powered_trucks FOR UPDATE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "delete_powered_trucks" ON powered_trucks FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Daily pre-use inspection records
CREATE TABLE IF NOT EXISTS truck_inspections (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  truck_id            uuid NOT NULL REFERENCES powered_trucks(id) ON DELETE CASCADE,
  inspection_date     date NOT NULL DEFAULT CURRENT_DATE,
  driver_name         text NOT NULL,
  checklist           jsonb NOT NULL DEFAULT '[]'::jsonb,
  discrepancy_notes   text,
  all_ok              boolean NOT NULL DEFAULT false,
  created_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE truck_inspections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_truck_inspections" ON truck_inspections FOR SELECT
  TO authenticated
  USING (
    truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l
        WHERE l.company_id = (
          SELECT p.company_id FROM user_profiles p WHERE p.id = auth.uid()
        )
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "insert_truck_inspections" ON truck_inspections FOR INSERT
  TO authenticated
  WITH CHECK (
    truck_id IN (
      SELECT t.id FROM powered_trucks t
      WHERE t.location_id IN (
        SELECT l.id FROM locations l
        WHERE l.company_id = (
          SELECT p.company_id FROM user_profiles p WHERE p.id = auth.uid()
        )
        UNION
        SELECT ula.location_id FROM user_location_assignments ula WHERE ula.user_id = auth.uid()
      )
    )
  );
