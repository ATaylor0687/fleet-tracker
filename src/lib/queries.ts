import { supabase } from './supabase';
import type {
  Company, ConfinedSpaceWorksheet, Equipment, EquipmentPart, EquipmentPartWithEquipment,
  InventoryItem, InventoryLog, Location, MaintenanceLog, MasterInventoryRow, Nh3MaintenanceLog,
  Nh3Tank, Part, PoweredTruck, SafetyChecklist, TruckInspection, UserProfile, UserLocationAssignment,
} from './types';

export async function uploadItemImage(file: File): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('item-images').upload(path, file);
  if (error) throw error;
  const { data } = supabase.storage.from('item-images').getPublicUrl(path);
  return data.publicUrl;
}

export async function fetchLocations(): Promise<Location[]> {
  const { data, error } = await supabase.from('locations').select('*').order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function fetchEquipment(locationId: string): Promise<Equipment[]> {
  const { data, error } = await supabase
    .from('equipment')
    .select('*')
    .eq('location_id', locationId)
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function fetchEquipmentById(id: string): Promise<Equipment | null> {
  const { data, error } = await supabase.from('equipment').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchEquipmentParts(equipmentId: string): Promise<EquipmentPart[]> {
  const { data, error } = await supabase
    .from('equipment_parts')
    .select('*, part:parts(*)')
    .eq('equipment_id', equipmentId)
    .order('created_at', { referencedTable: 'parts' });
  if (error) throw error;
  return (data ?? []) as EquipmentPart[];
}

export async function fetchInventory(locationId: string): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory')
    .select('*, part:parts(*)')
    .eq('location_id', locationId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as InventoryItem[];
}

export async function fetchAllParts(): Promise<Part[]> {
  const { data, error } = await supabase.from('parts').select('*').order('name');
  if (error) throw error;
  return data ?? [];
}

export async function fetchMaintenanceLogs(equipmentId: string): Promise<MaintenanceLog[]> {
  // Auto-archive records older than 1 year (silently — don't block the fetch if it fails)
  try { await supabase.rpc('auto_archive_old_maintenance_logs', { p_equipment_id: equipmentId }); } catch {}

  const { data, error } = await supabase
    .from('maintenance_logs')
    .select('*, parts_used:maintenance_log_parts(*, part:parts(*))')
    .eq('equipment_id', equipmentId)
    .order('performed_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as MaintenanceLog[];
}

export async function fetchConfinedSpaceWorksheet(maintenanceLogId: string): Promise<ConfinedSpaceWorksheet | null> {
  const { data, error } = await supabase
    .from('confined_space_worksheets')
    .select('*')
    .eq('maintenance_log_id', maintenanceLogId)
    .maybeSingle();
  if (error) throw error;
  return data as ConfinedSpaceWorksheet | null;
}

export async function insertLocation(
  name: string,
  description: string,
  notification_email: string,
  subcategory?: string,
  company_id?: string | null
) {
  const { data, error } = await supabase
    .from('locations')
    .insert({ name, description, notification_email, subcategory: subcategory || null, company_id: company_id || null })
    .select()
    .single();
  if (error) throw error;
  return data as Location;
}

export async function insertEquipment(payload: {
  location_id: string;
  name: string;
  description: string;
  model: string;
  serial_number: string;
  qr_code_data: string;
  image_url?: string | null;
}) {
  const { data, error } = await supabase.from('equipment').insert(payload).select().single();
  if (error) throw error;
  return data as Equipment;
}

export async function insertPart(payload: { name: string; part_number: string; description: string; unit: string; inspection_interval_days: number; image_url?: string | null }) {
  const { data, error } = await supabase.from('parts').insert(payload).select().single();
  if (error) throw error;
  return data as Part;
}

export async function insertEquipmentPart(payload: {
  equipment_id: string;
  part_id: string;
  quantity_needed: number;
  notes: string;
}) {
  const { error } = await supabase.from('equipment_parts').insert(payload);
  if (error) throw error;
}

export async function insertInventoryItem(payload: {
  location_id: string;
  part_id: string;
  quantity_available: number;
  reorder_point: number;
}) {
  const { error } = await supabase.from('inventory').upsert(payload, { onConflict: 'location_id,part_id' });
  if (error) throw error;
}

export async function updateInventoryQuantity(id: string, quantity_available: number) {
  const { error } = await supabase
    .from('inventory')
    .update({ quantity_available, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function insertMaintenanceLog(
  log: {
    equipment_id: string;
    performed_by: string;
    maintenance_type: string;
    notes: string;
    performed_at: string;
    confined_space_required: boolean;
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
  },
  partsUsed: Array<{ part_id: string; quantity_used: number }>,
  confinedSpaceWorksheet?: Omit<ConfinedSpaceWorksheet, 'id' | 'maintenance_log_id' | 'created_at'> | null
) {
  const { data, error } = await supabase.from('maintenance_logs').insert(log).select().single();
  if (error) throw error;
  if (partsUsed.length > 0) {
    const { error: partsError } = await supabase.from('maintenance_log_parts').insert(
      partsUsed.map((p) => ({ ...p, maintenance_log_id: data.id }))
    );
    if (partsError) throw partsError;
  }
  if (log.confined_space_required && confinedSpaceWorksheet) {
    const { error: cswError } = await supabase.from('confined_space_worksheets').insert({
      ...confinedSpaceWorksheet,
      maintenance_log_id: data.id,
    });
    if (cswError) throw cswError;
  }
  return data as MaintenanceLog;
}

export async function deleteEquipmentPart(id: string) {
  const { error } = await supabase.from('equipment_parts').delete().eq('id', id);
  if (error) throw error;
}

export async function updateEquipmentPart(id: string, payload: { quantity_needed: number; notes: string }) {
  const { data, error } = await supabase
    .from('equipment_parts')
    .update(payload)
    .eq('id', id)
    .select('*, part:parts(*)')
    .single();
  if (error) throw error;
  return data as EquipmentPart;
}

export async function markEquipmentPartInspected(id: string): Promise<EquipmentPart> {
  const { data, error } = await supabase
    .from('equipment_parts')
    .update({ last_inspected_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, part:parts(*)')
    .single();
  if (error) throw error;
  return data as EquipmentPart;
}

export async function fetchEquipmentPartsByEquipmentIds(
  equipmentIds: string[]
): Promise<EquipmentPartWithEquipment[]> {
  if (equipmentIds.length === 0) return [];
  const { data, error } = await supabase
    .from('equipment_parts')
    .select('*, part:parts(*), equipment:equipment!equipment_id(id, name)')
    .in('equipment_id', equipmentIds);
  if (error) throw error;
  return (data ?? []) as EquipmentPartWithEquipment[];
}

export async function updatePart(id: string, payload: { name: string; part_number: string; description: string; unit: string; inspection_interval_days: number; image_url?: string | null }) {
  const { data, error } = await supabase.from('parts').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as Part;
}

export async function deleteInventoryItem(id: string) {
  const { error } = await supabase.from('inventory').delete().eq('id', id);
  if (error) throw error;
}

export async function updateEquipment(id: string, payload: {
  name: string;
  description: string;
  model: string;
  serial_number: string;
  image_url?: string | null;
}) {
  const { data, error } = await supabase.from('equipment').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as Equipment;
}

export async function deleteEquipment(id: string) {
  const { error } = await supabase.from('equipment').delete().eq('id', id);
  if (error) throw error;
}

export async function updateLocation(id: string, payload: {
  name: string;
  description: string;
  notification_email: string;
  subcategory: string;
  company_id?: string | null;
}) {
  const { data, error } = await supabase.from('locations').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as Location;
}

export async function deleteLocation(id: string) {
  const { error } = await supabase.from('locations').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchInventoryLogs(locationId: string): Promise<InventoryLog[]> {
  const { data, error } = await supabase
    .from('inventory_logs')
    .select('*, part:parts(*)')
    .eq('location_id', locationId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as InventoryLog[];
}

// Company functions
export async function fetchCompanies(): Promise<Company[]> {
  const { data, error } = await supabase.from('companies').select('*').order('name');
  if (error) throw error;
  return data ?? [];
}

export async function insertCompany(name: string): Promise<Company> {
  const { data, error } = await supabase.from('companies').insert({ name }).select().single();
  if (error) throw error;
  return data as Company;
}

export async function updateCompany(id: string, name: string): Promise<Company> {
  const { data, error } = await supabase.from('companies').update({ name }).eq('id', id).select().single();
  if (error) throw error;
  return data as Company;
}

export async function updateCompanyFeatures(
  id: string,
  features: {
    feature_powered_trucks: boolean;
    feature_inventory: boolean;
    feature_qr_codes: boolean;
    feature_safety_checks: boolean;
    feature_nh3: boolean;
  }
): Promise<Company> {
  const { data, error } = await supabase.from('companies').update(features).eq('id', id).select().single();
  if (error) throw error;
  return data as Company;
}

export async function deleteCompany(id: string) {
  const { error } = await supabase.from('companies').delete().eq('id', id);
  if (error) throw error;
}

export async function findCompanyByCode(code: string): Promise<{ id: string; name: string } | null> {
  const { data, error } = await supabase.rpc('find_company_by_code', { p_code: code });
  if (error) throw error;
  return (data && data.length > 0) ? data[0] : null;
}

export async function fetchCompaniesForSignup(): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.rpc('list_companies_for_signup');
  if (error) throw error;
  return (data ?? []) as { id: string; name: string }[];
}

export async function fetchLocationsForSignup(companyId: string): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.rpc('list_locations_for_signup', { p_company_id: companyId });
  if (error) throw error;
  return (data ?? []) as { id: string; name: string }[];
}

export async function fetchUserCompany(companyId: string): Promise<Company | null> {
  const { data, error } = await supabase.from('companies').select('*').eq('id', companyId).maybeSingle();
  if (error) throw error;
  return data as Company | null;
}

// User management functions (admin only)
export async function fetchAllUsers(): Promise<UserProfile[]> {
  const { data, error } = await supabase.from('user_profiles').select('*').order('created_at');
  if (error) throw error;
  return (data ?? []) as UserProfile[];
}

export async function updateUserRole(userId: string, role: 'admin' | 'user') {
  const { data, error } = await supabase
    .from('user_profiles')
    .update({ role })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data as UserProfile;
}

export async function fetchUserAssignments(userId: string): Promise<UserLocationAssignment[]> {
  const { data, error } = await supabase
    .from('user_location_assignments')
    .select('*, location:locations(*)')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as UserLocationAssignment[];
}

export async function fetchAllLocationAssignments(): Promise<{ location_id: string; user_id: string }[]> {
  const { data, error } = await supabase
    .from('user_location_assignments')
    .select('location_id, user_id');
  if (error) throw error;
  return (data ?? []) as { location_id: string; user_id: string }[];
}

export async function assignUserToLocation(userId: string, locationId: string) {
  const { data, error } = await supabase
    .from('user_location_assignments')
    .insert({ user_id: userId, location_id: locationId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function removeUserLocationAssignment(assignmentId: string) {
  const { error } = await supabase
    .from('user_location_assignments')
    .delete()
    .eq('id', assignmentId);
  if (error) throw error;
}

export async function adminCreateUser(payload: {
  email: string;
  password: string;
  displayName: string;
  role: 'admin' | 'user';
  locationIds: string[];
}): Promise<{ userId: string }> {
  const { data, error } = await supabase.functions.invoke('create-user', { body: payload });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as { userId: string };
}

export async function fetchMasterInventory(locationIds: string[]): Promise<MasterInventoryRow[]> {  if (locationIds.length === 0) return [];
  const { data, error } = await supabase
    .from('inventory')
    .select('id, location_id, quantity_available, reorder_point, part:parts(*), location:locations(id, name)')
    .in('location_id', locationIds)
    .order('quantity_available');
  if (error) throw error;

  const map = new Map<string, MasterInventoryRow>();
  for (const row of (data ?? [])) {
    const part = row.part as Part;
    const location = row.location as { id: string; name: string };
    if (!part || !location) continue;
    if (!map.has(part.id)) {
      map.set(part.id, {
        part_id: part.id,
        part_name: part.name,
        part_number: part.part_number,
        unit: part.unit,
        description: part.description,
        total_quantity: 0,
        locations: [],
        any_low: false,
      });
    }
    const entry = map.get(part.id)!;
    entry.total_quantity += row.quantity_available;
    const isLow = row.quantity_available <= row.reorder_point;
    if (isLow) entry.any_low = true;
    entry.locations.push({
      location_id: location.id,
      location_name: location.name,
      inventory_id: row.id,
      quantity_available: row.quantity_available,
      reorder_point: row.reorder_point,
    });
  }

  return Array.from(map.values()).sort((a, b) => a.part_name.localeCompare(b.part_name));
}

// Powered Trucks
export async function fetchPoweredTrucks(locationId: string): Promise<PoweredTruck[]> {
  const { data, error } = await supabase
    .from('powered_trucks')
    .select('*')
    .eq('location_id', locationId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as PoweredTruck[];
}

export async function insertPoweredTruck(payload: {
  location_id: string;
  company_id: string | null;
  name: string;
  truck_type: string;
  make: string;
  model: string;
  serial_number: string;
  year: number | null;
  qr_code_data: string;
  image_url?: string | null;
}): Promise<PoweredTruck> {
  const { data, error } = await supabase.from('powered_trucks').insert(payload).select().single();
  if (error) throw error;
  return data as PoweredTruck;
}

export async function updatePoweredTruck(id: string, payload: {
  name: string;
  make: string;
  model: string;
  serial_number: string;
  year: number | null;
  image_url?: string | null;
}): Promise<PoweredTruck> {
  const { data, error } = await supabase.from('powered_trucks').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as PoweredTruck;
}

export async function deletePoweredTruck(id: string): Promise<void> {
  const { error } = await supabase.from('powered_trucks').delete().eq('id', id);
  if (error) throw error;
}

// Truck Inspections
export async function fetchTruckInspections(truckId: string, includeArchived = false): Promise<TruckInspection[]> {
  // Auto-archive records older than 30 days (silently — don't block the fetch if it fails)
  try { await supabase.rpc('auto_archive_old_truck_inspections', { p_truck_id: truckId }); } catch {}

  let query = supabase
    .from('truck_inspections')
    .select('*')
    .eq('truck_id', truckId)
    .order('inspection_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (!includeArchived) query = query.eq('is_archived', false);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as TruckInspection[];
}

export async function archiveTruckInspection(id: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('truck_inspections')
    .update({ is_archived: archived })
    .eq('id', id);
  if (error) throw error;
}

export async function insertTruckInspection(payload: {
  truck_id: string;
  inspection_date: string;
  driver_name: string;
  checklist: object[];
  discrepancy_notes: string;
  all_ok: boolean;
  created_by: string | null;
}): Promise<TruckInspection> {
  const { data, error } = await supabase.from('truck_inspections').insert(payload).select().single();
  if (error) throw error;
  return data as TruckInspection;
}

// Equipment Safety Checklists
export async function fetchSafetyChecklists(equipmentId: string): Promise<SafetyChecklist[]> {
  const { data, error } = await supabase
    .from('equipment_safety_checklists')
    .select('*')
    .eq('equipment_id', equipmentId)
    .order('check_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SafetyChecklist[];
}

export async function insertSafetyChecklist(payload: {
  equipment_id: string;
  frequency: 'daily' | 'weekly' | 'quarterly';
  checked_by: string;
  check_date: string;
  items: object[];
  all_pass: boolean;
  notes: string;
}): Promise<SafetyChecklist> {
  const { data, error } = await supabase.from('equipment_safety_checklists').insert(payload).select().single();
  if (error) throw error;
  return data as SafetyChecklist;
}

// NH3 Tanks
export async function fetchNh3Tanks(locationId: string): Promise<Nh3Tank[]> {
  const { data, error } = await supabase
    .from('nh3_tanks')
    .select('*')
    .eq('location_id', locationId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as Nh3Tank[];
}

export async function fetchNh3TankById(id: string): Promise<Nh3Tank | null> {
  const { data, error } = await supabase.from('nh3_tanks').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Nh3Tank | null;
}

export async function insertNh3Tank(payload: {
  location_id: string;
  company_id: string | null;
  name: string;
  tank_number: string;
  size_gallons: number | null;
  bearing_info: string;
  tire_info: string;
  is_painted: boolean;
  painted_date: string | null;
  last_valve_check: string | null;
  valve_check_notes: string;
  image_url?: string | null;
}): Promise<Nh3Tank> {
  const { data, error } = await supabase.from('nh3_tanks').insert(payload).select().single();
  if (error) throw error;
  return data as Nh3Tank;
}

export async function updateNh3Tank(id: string, payload: {
  name: string;
  tank_number: string;
  size_gallons: number | null;
  bearing_info: string;
  tire_info: string;
  is_painted: boolean;
  painted_date: string | null;
  last_valve_check: string | null;
  valve_check_notes: string;
  image_url?: string | null;
}): Promise<Nh3Tank> {
  const { data, error } = await supabase.from('nh3_tanks').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data as Nh3Tank;
}

export async function deleteNh3Tank(id: string): Promise<void> {
  const { error } = await supabase.from('nh3_tanks').delete().eq('id', id);
  if (error) throw error;
}

// NH3 Maintenance Logs
export async function fetchNh3MaintenanceLogs(tankId: string, includeArchived = false): Promise<Nh3MaintenanceLog[]> {
  let query = supabase
    .from('nh3_maintenance_logs')
    .select('*')
    .eq('tank_id', tankId)
    .order('performed_at', { ascending: false });
  if (!includeArchived) query = query.eq('is_archived', false);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Nh3MaintenanceLog[];
}

export async function insertNh3MaintenanceLog(payload: {
  tank_id: string;
  performed_by: string;
  maintenance_type: string;
  notes: string;
  performed_at: string;
  created_by: string | null;
}): Promise<Nh3MaintenanceLog> {
  const { data, error } = await supabase.from('nh3_maintenance_logs').insert(payload).select().single();
  if (error) throw error;
  return data as Nh3MaintenanceLog;
}

export async function archiveNh3MaintenanceLog(id: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('nh3_maintenance_logs')
    .update({ is_archived: archived })
    .eq('id', id);
  if (error) throw error;
}
