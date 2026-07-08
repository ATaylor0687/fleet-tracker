export interface Company {
  id: string;
  name: string;
  code: string;
  created_at: string;
  feature_powered_trucks: boolean;
  feature_inventory: boolean;
  feature_qr_codes: boolean;
  feature_safety_checks: boolean;
  feature_nh3: boolean;
}

export interface CompanyFeatures {
  poweredTrucks: boolean;
  inventory: boolean;
  qrCodes: boolean;
  safetyChecks: boolean;
  nh3: boolean;
}

export interface Location {
  id: string;
  name: string;
  description: string | null;
  notification_email: string | null;
  subcategory: string | null;
  company_id: string | null;
  created_at: string;
}

export interface Equipment {
  id: string;
  location_id: string;
  name: string;
  description: string | null;
  model: string | null;
  serial_number: string | null;
  qr_code_data: string;
  image_url: string | null;
  created_at: string;
}

export interface Part {
  id: string;
  name: string;
  part_number: string | null;
  description: string | null;
  unit: string;
  inspection_interval_days: number;
  image_url: string | null;
  created_at: string;
}

export interface EquipmentPart {
  id: string;
  equipment_id: string;
  part_id: string;
  quantity_needed: number;
  notes: string | null;
  last_inspected_at: string | null;
  part?: Part;
}

export interface EquipmentPartWithEquipment extends EquipmentPart {
  equipment?: { id: string; name: string };
}

export interface InventoryItem {
  id: string;
  location_id: string;
  part_id: string;
  quantity_available: number;
  reorder_point: number;
  updated_at: string;
  part?: Part;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  isCustom: boolean;
}

export interface AtmosphericReading {
  id: string;
  time: string;
  o2: string;
  lel: string;
  co: string;
  h2s: string;
  tested_by: string;
}

export interface ConfinedSpaceWorksheet {
  id: string;
  maintenance_log_id: string;
  permit_number: string | null;
  space_name: string | null;
  work_description: string | null;
  entry_supervisor: string | null;
  authorized_entrants: string | null;
  attendant: string | null;
  valid_until: string | null;
  atmospheric_readings: AtmosphericReading[];
  pre_entry_checklist: ChecklistItem[];
  ppe_checklist: ChecklistItem[];
  additional_hazards: ChecklistItem[];
  notes: string | null;
  created_at: string;
}

export interface MaintenanceLog {
  id: string;
  equipment_id: string;
  performed_by: string;
  maintenance_type: string;
  notes: string | null;
  performed_at: string;
  created_at: string;
  is_archived: boolean;
  parts_used?: MaintenanceLogPart[];
  confined_space_required: boolean;
  confined_space_worksheet?: ConfinedSpaceWorksheet | null;
  loto_required: boolean;
  loto_device_id: string | null;
  loto_energy_source: string | null;
  loto_lock_location: string | null;
  loto_verified_by: string | null;
  loto_removed_at: string | null;
  hotwork_required: boolean;
  hotwork_permit_number: string | null;
  hotwork_fire_watch: string | null;
  hotwork_duration_minutes: number | null;
  hotwork_combustibles_clear: boolean;
  hotwork_extinguisher_onsite: boolean;
  hotwork_sprinklers_operational: boolean;
  hotwork_ventilation_adequate: boolean;
  hotwork_barriers_in_place: boolean;
  hotwork_adjacent_notified: boolean;
  hotwork_work_area_clear: boolean;
}

export interface MaintenanceLogPart {
  id: string;
  maintenance_log_id: string;
  part_id: string;
  quantity_used: number;
  part?: Part;
}

export interface InventoryLog {
  id: string;
  location_id: string;
  part_id: string;
  old_quantity: number;
  new_quantity: number;
  change_amount: number;
  created_at: string;
  part?: Part;
}

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'user';
  company_id: string | null;
  display_name: string | null;
  created_at: string;
}

export interface UserLocationAssignment {
  id: string;
  user_id: string;
  location_id: string;
  created_at: string;
  location?: Location;
}

export interface MasterInventoryRow {
  part_id: string;
  part_name: string;
  part_number: string | null;
  unit: string;
  description: string | null;
  total_quantity: number;
  locations: {
    location_id: string;
    location_name: string;
    inventory_id: string;
    quantity_available: number;
    reorder_point: number;
  }[];
  any_low: boolean;
}

export type TruckType = 'forklift' | 'wheel_loader' | 'skid_steer';

export interface PoweredTruck {
  id: string;
  location_id: string;
  company_id: string | null;
  name: string;
  truck_type: TruckType;
  make: string | null;
  model: string | null;
  serial_number: string | null;
  year: number | null;
  qr_code_data: string;
  image_url: string | null;
  created_at: string;
}

export interface TruckChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface TruckInspection {
  id: string;
  truck_id: string;
  inspection_date: string;
  driver_name: string;
  checklist: TruckChecklistItem[];
  discrepancy_notes: string | null;
  all_ok: boolean;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
}

export interface SafetyChecklistItem {
  id: string;
  category: string;
  label: string;
  passed: boolean | null; // true = pass, false = fail, null = N/A
  notes: string;
}

export interface SafetyChecklist {
  id: string;
  equipment_id: string;
  frequency: 'daily' | 'weekly' | 'quarterly';
  checked_by: string;
  check_date: string;
  items: SafetyChecklistItem[];
  all_pass: boolean;
  notes: string | null;
  created_at: string;
}

export type View = 'dashboard' | 'location' | 'equipment' | 'truck' | 'nh3_tank';

export interface Nh3Tank {
  id: string;
  location_id: string;
  company_id: string | null;
  name: string;
  tank_number: string | null;
  size_gallons: number | null;
  bearing_info: string | null;
  tire_info: string | null;
  is_painted: boolean;
  painted_date: string | null;
  last_valve_check: string | null;
  valve_check_notes: string | null;
  image_url: string | null;
  created_at: string;
}

export interface Nh3MaintenanceLog {
  id: string;
  tank_id: string;
  performed_by: string;
  maintenance_type: string;
  notes: string | null;
  performed_at: string;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
}
