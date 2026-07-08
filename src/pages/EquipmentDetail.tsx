import { useEffect, useState, useCallback } from 'react';
import { QrCode, Wrench, Package, Plus, Trash2, ChevronLeft, Clock, User, Tag, AlertCircle, Lock, ShieldCheck, Unlock, Flame, Shield, Pencil, Download, Zap, Wind, ChevronDown, ChevronUp, Archive, X, Check, CheckCircle2, AlertTriangle, Timer } from 'lucide-react';
import { fetchEquipmentParts, fetchMaintenanceLogs, fetchAllParts, deleteEquipmentPart, fetchConfinedSpaceWorksheet, updateEquipmentPart, markEquipmentPartInspected } from '../lib/queries';
import { useFeatures } from '../lib/auth';
import type { ConfinedSpaceWorksheet, Equipment, EquipmentPart, MaintenanceLog, Part } from '../lib/types';
import AssignPartModal from '../components/modals/AssignPartModal';
import AddPartModal from '../components/modals/AddPartModal';
import AddMaintenanceModal from '../components/modals/AddMaintenanceModal';
import QRCodeModal from '../components/modals/QRCodeModal';
import EquipmentModal from '../components/modals/EquipmentModal';
import EquipmentSafetyTab from '../components/EquipmentSafetyTab';

interface Props {
  equipment: Equipment;
  onBack: () => void;
  onEquipmentUpdated: (equipment: Equipment) => void;
}

const MAINTENANCE_TYPE_COLORS: Record<string, string> = {
  Preventive: 'bg-blue-100 text-blue-700',
  Corrective: 'bg-orange-100 text-orange-700',
  Inspection: 'bg-slate-100 text-slate-600',
  Lubrication: 'bg-green-100 text-green-700',
  Replacement: 'bg-red-100 text-red-700',
  Calibration: 'bg-cyan-100 text-cyan-700',
  Emergency: 'bg-red-200 text-red-800',
  Other: 'bg-slate-100 text-slate-600',
};

const INTERVAL_LABELS: Record<number, string> = {
  1: 'Daily', 7: 'Weekly', 14: 'Bi-Weekly',
  30: 'Monthly', 90: 'Quarterly', 180: 'Semi-Annual', 365: 'Annual',
};

function getIntervalLabel(days: number): string {
  return INTERVAL_LABELS[days] ?? `Every ${days} days`;
}

function getInspectionStatus(intervalDays: number, lastInspectedAt: string | null) {
  if (!intervalDays) return null;
  const nowMs = Date.now();
  const intervalMs = intervalDays * 24 * 60 * 60 * 1000;
  const lastMs = lastInspectedAt ? new Date(lastInspectedAt).getTime() : 0;
  const nextDueMs = lastMs + intervalMs;
  const overdueDays = Math.floor((nowMs - nextDueMs) / (24 * 60 * 60 * 1000));

  if (!lastInspectedAt) return { status: 'overdue' as const, overdueDays: null, nextDue: null };
  if (overdueDays > 0) return { status: 'overdue' as const, overdueDays, nextDue: new Date(nextDueMs) };
  const daysUntil = -overdueDays;
  if (daysUntil <= 7) return { status: 'due-soon' as const, overdueDays: null, nextDue: new Date(nextDueMs) };
  return { status: 'ok' as const, overdueDays: null, nextDue: new Date(nextDueMs) };
}

function InspectionBadge({ intervalDays, lastInspectedAt }: { intervalDays: number; lastInspectedAt: string | null }) {
  const status = getInspectionStatus(intervalDays, lastInspectedAt);
  if (!status) return null;

  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  if (status.status === 'overdue') {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <span className="inline-flex items-center gap-1 text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
          <AlertTriangle size={10} />
          {status.overdueDays != null ? `${status.overdueDays}d overdue` : 'Never inspected'}
        </span>
        <span className="text-[10px] text-slate-400">{getIntervalLabel(intervalDays)}</span>
      </div>
    );
  }
  if (status.status === 'due-soon') {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
          <Timer size={10} /> Due {fmt(status.nextDue!)}
        </span>
        <span className="text-[10px] text-slate-400">{getIntervalLabel(intervalDays)}</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className="inline-flex items-center gap-1 text-xs font-medium bg-green-50 text-green-700 px-2 py-0.5 rounded-full">
        <CheckCircle2 size={10} /> Due {fmt(status.nextDue!)}
      </span>
      <span className="text-[10px] text-slate-400">{getIntervalLabel(intervalDays)}</span>
    </div>
  );
}

function esc(v: string | number | null | undefined) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function downloadXLS(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const th = headers.map((h) => `<th style="background:#1e293b;color:#fff;padding:6px 10px;font-size:12px;white-space:nowrap;">${esc(h)}</th>`).join('');
  const bodyRows = rows.map((row, ri) => {
    const bg = ri % 2 === 0 ? '#ffffff' : '#f8fafc';
    const tds = row.map((c) => `<td style="padding:5px 10px;font-size:11px;background:${bg};border-bottom:1px solid #e2e8f0;">${esc(c)}</td>`).join('');
    return `<tr>${tds}</tr>`;
  }).join('');
  const html = `<table border="1" cellspacing="0"><thead><tr>${th}</tr></thead><tbody>${bodyRows}</tbody></table>`;
  const blob = new Blob([`\uFEFF${html}`], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportMaintenanceLogs(logs: MaintenanceLog[], equipmentName: string) {
  const headers = [
    'Date/Time', 'Type', 'Performed By', 'Notes', 'Parts Used',
    'Confined Space', 'LOTO Required', 'LOTO Device ID', 'Energy Source', 'Lock Location', 'Verified By', 'Lockout Status',
    'Hot Work Required', 'Permit #', 'Fire Watch', 'Fire Watch Duration (min)',
    'Combustibles Clear', 'Extinguisher On-Site', 'Sprinklers Operational',
    'Ventilation Adequate', 'Barriers In Place', 'Adjacent Notified', 'Work Area Clear',
  ];
  const rows = logs.map((l) => [
    new Date(l.performed_at).toLocaleString(), l.maintenance_type, l.performed_by, l.notes ?? '',
    (l.parts_used ?? []).map((p) => `${p.part?.name ?? 'Unknown'} x${p.quantity_used}`).join('; '),
    l.confined_space_required ? 'Yes' : 'No',
    l.loto_required ? 'Yes' : 'No', l.loto_device_id ?? '', l.loto_energy_source ?? '', l.loto_lock_location ?? '', l.loto_verified_by ?? '',
    l.loto_removed_at ? `Removed ${new Date(l.loto_removed_at).toLocaleString()}` : (l.loto_required ? 'Active' : ''),
    l.hotwork_required ? 'Yes' : 'No', l.hotwork_permit_number ?? '', l.hotwork_fire_watch ?? '', l.hotwork_duration_minutes ?? '',
    l.hotwork_combustibles_clear ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_extinguisher_onsite ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_sprinklers_operational ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_ventilation_adequate ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_barriers_in_place ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_adjacent_notified ? 'Yes' : (l.hotwork_required ? 'No' : ''),
    l.hotwork_work_area_clear ? 'Yes' : (l.hotwork_required ? 'No' : ''),
  ]);
  downloadXLS(`${equipmentName}_Maintenance_Log`, headers, rows);
}

function exportLOTOForms(logs: MaintenanceLog[], equipmentName: string) {
  const lotoLogs = logs.filter((l) => l.loto_required);
  if (!lotoLogs.length) return;
  downloadXLS(`${equipmentName}_LOTO_Forms`,
    ['Date/Time', 'Performed By', 'Type', 'Device ID', 'Energy Source', 'Lock Location', 'Verified By', 'Status', 'Removed At', 'Notes'],
    lotoLogs.map((l) => [
      new Date(l.performed_at).toLocaleString(), l.performed_by, l.maintenance_type,
      l.loto_device_id ?? '', l.loto_energy_source ?? '', l.loto_lock_location ?? '',
      l.loto_verified_by ?? '', l.loto_removed_at ? 'Removed' : 'Active',
      l.loto_removed_at ? new Date(l.loto_removed_at).toLocaleString() : '', l.notes ?? '',
    ])
  );
}

function exportConfinedSpaceWorksheet(ws: ConfinedSpaceWorksheet, equipmentName: string, log: MaintenanceLog) {
  const rows: (string | number | null | undefined)[][] = [];

  // Header info section
  rows.push(['CONFINED SPACE ENTRY PERMIT', '', '', '']);
  rows.push(['Equipment:', equipmentName, 'Date:', new Date(log.performed_at).toLocaleString()]);
  rows.push(['Permit Number:', ws.permit_number ?? '', 'Valid Until:', ws.valid_until ? new Date(ws.valid_until).toLocaleString() : '']);
  rows.push(['Space Name/ID:', ws.space_name ?? '', '', '']);
  rows.push(['Work Performed By:', log.performed_by, 'Maintenance Type:', log.maintenance_type]);
  rows.push(['Entry Supervisor:', ws.entry_supervisor ?? '', 'Attendant:', ws.attendant ?? '']);
  rows.push(['Authorized Entrants:', ws.authorized_entrants ?? '', '', '']);
  rows.push(['Work to be Performed:', ws.work_description ?? '', '', '']);
  rows.push(['Notes:', ws.notes ?? '', '', '']);
  rows.push(['', '', '', '']);

  // Atmospheric readings
  rows.push(['ATMOSPHERIC READINGS', '', '', '']);
  rows.push(['Time', 'O2 %', 'LEL %', 'CO ppm', 'H2S ppm', 'Tested By']);
  for (const r of ws.atmospheric_readings) {
    rows.push([r.time, r.o2, r.lel, r.co, r.h2s, r.tested_by]);
  }
  rows.push(['', '', '', '']);

  // Hazards
  rows.push(['IDENTIFIED HAZARDS', '']);
  for (const item of ws.additional_hazards) {
    rows.push([item.checked ? 'YES' : 'NO', item.label]);
  }
  rows.push(['', '']);

  // Pre-entry checklist
  rows.push(['PRE-ENTRY CHECKLIST', '']);
  for (const item of ws.pre_entry_checklist) {
    rows.push([item.checked ? 'COMPLETE' : 'INCOMPLETE', item.label]);
  }
  rows.push(['', '']);

  // PPE checklist
  rows.push(['PPE / EQUIPMENT CHECKLIST', '']);
  for (const item of ws.ppe_checklist) {
    rows.push([item.checked ? 'COMPLETE' : 'INCOMPLETE', item.label]);
  }

  downloadXLS(`${equipmentName}_ConfinedSpace_${ws.permit_number || log.id.slice(0, 8)}`,
    ['Field', 'Value', 'Field 2', 'Value 2'],
    rows
  );
}

function ConfinedSpaceBadge({ log, equipmentName }: { log: MaintenanceLog; equipmentName: string }) {
  const [ws, setWs] = useState<ConfinedSpaceWorksheet | null | 'loading'>('loading');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    fetchConfinedSpaceWorksheet(log.id).then(setWs).catch(() => setWs(null));
  }, [log.id]);

  if (ws === 'loading') return null;

  return (
    <div className="bg-blue-50 border border-blue-100 rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-blue-100/50 transition-colors"
      >
        <div className="flex items-center gap-1.5 text-blue-700">
          <Wind size={14} />
          <span className="text-xs font-semibold">Confined Space Permit</span>
          {ws?.permit_number && <span className="text-xs text-blue-500">#{ws.permit_number}</span>}
        </div>
        <div className="flex items-center gap-2">
          {ws && (
            <button
              onClick={(e) => { e.stopPropagation(); exportConfinedSpaceWorksheet(ws, equipmentName, log); }}
              className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-0.5 rounded border border-blue-200 bg-white hover:bg-blue-50 transition-colors"
            >
              <Download size={11} /> Excel
            </button>
          )}
          {expanded ? <ChevronUp size={14} className="text-blue-400" /> : <ChevronDown size={14} className="text-blue-400" />}
        </div>
      </button>

      {expanded && ws && (
        <div className="px-3 pb-3 pt-1 border-t border-blue-100 space-y-2">
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
            {ws.space_name && <span><span className="font-medium text-slate-500">Space:</span> {ws.space_name}</span>}
            {ws.entry_supervisor && <span><span className="font-medium text-slate-500">Supervisor:</span> {ws.entry_supervisor}</span>}
            {ws.attendant && <span><span className="font-medium text-slate-500">Attendant:</span> {ws.attendant}</span>}
            {ws.valid_until && <span><span className="font-medium text-slate-500">Valid Until:</span> {new Date(ws.valid_until).toLocaleString()}</span>}
            {ws.authorized_entrants && <span className="col-span-2"><span className="font-medium text-slate-500">Entrants:</span> {ws.authorized_entrants}</span>}
          </div>

          {ws.atmospheric_readings.length > 0 && ws.atmospheric_readings.some((r) => r.o2 || r.lel) && (
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Atmospheric Readings</p>
              <div className="grid grid-cols-3 gap-1">
                {ws.atmospheric_readings.filter((r) => r.o2 || r.lel || r.co || r.h2s).map((r) => (
                  <div key={r.id} className="bg-white rounded border border-blue-100 px-2 py-1 text-xs">
                    {r.time && <p className="font-medium text-slate-500">{r.time}</p>}
                    <p>O2: {r.o2 || '—'}% | LEL: {r.lel || '—'}%</p>
                    <p>CO: {r.co || '—'}ppm | H2S: {r.h2s || '—'}ppm</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { label: 'Pre-Entry', items: ws.pre_entry_checklist },
              { label: 'PPE', items: ws.ppe_checklist },
            ].map(({ label, items }) => {
              const done = items.filter((i) => i.checked).length;
              return (
                <div key={label} className="bg-white border border-blue-100 rounded px-2 py-1.5">
                  <p className="font-semibold text-slate-600 mb-0.5">{label} Checklist</p>
                  <p className={`font-bold ${done === items.length ? 'text-green-600' : 'text-amber-600'}`}>
                    {done}/{items.length} complete
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {expanded && !ws && (
        <p className="px-3 pb-3 text-xs text-slate-400 italic">No worksheet data found.</p>
      )}
    </div>
  );
}

function EditPartRow({
  ep,
  onSaved,
  onCancel,
}: {
  ep: EquipmentPart;
  onSaved: (updated: EquipmentPart) => void;
  onCancel: () => void;
}) {
  const [qty, setQty] = useState(ep.quantity_needed);
  const [notes, setNotes] = useState(ep.notes ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await updateEquipmentPart(ep.id, { quantity_needed: qty, notes });
      onSaved(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-3 flex-1 min-w-0">
      <div className="flex items-center gap-1.5">
        <label className="text-xs text-slate-500">Qty</label>
        <input
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(parseInt(e.target.value) || 1)}
          className="w-16 border border-slate-200 rounded-md px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes..."
        className="flex-1 border border-slate-200 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <button onClick={save} disabled={saving} className="text-green-600 hover:text-green-700 disabled:opacity-50 flex-shrink-0">
        <Check size={15} />
      </button>
      <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
        <X size={15} />
      </button>
    </div>
  );
}

function LogExpandedBody({ log, equipmentName, formatDate }: { log: MaintenanceLog; equipmentName: string; formatDate: (d: string) => string }) {
  return (
    <div className="border-t border-slate-100 px-4 pt-3 pb-4 space-y-3">
      {log.notes && <p className="text-sm text-slate-600 leading-relaxed">{log.notes}</p>}

      {log.parts_used && log.parts_used.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">Parts Used:</p>
          <div className="flex flex-wrap gap-1.5">
            {log.parts_used.map((pu) => (
              <span key={pu.id} className="flex items-center gap-1 text-xs bg-slate-50 border border-slate-100 rounded-md px-2 py-1">
                <AlertCircle size={10} className="text-slate-400" />
                {pu.part?.name ?? 'Unknown'} x {pu.quantity_used}
              </span>
            ))}
          </div>
        </div>
      )}

      {(log.confined_space_required || log.loto_required || log.hotwork_required) && (
        <div className="space-y-2">
          {log.confined_space_required && <ConfinedSpaceBadge log={log} equipmentName={equipmentName} />}
          {log.loto_required && (
            <div className="flex items-start gap-3 bg-orange-50 border border-orange-100 px-3 py-2.5 rounded-lg">
              <div className="flex items-center gap-1.5 text-orange-600 flex-shrink-0">
                <Lock size={14} />
                <span className="text-xs font-semibold">LOTO</span>
              </div>
              <div className="flex-1 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
                {log.loto_device_id && <span><span className="font-medium text-slate-500">Device:</span> {log.loto_device_id}</span>}
                {log.loto_energy_source && <span className="flex items-center gap-1"><Zap size={11} className="text-orange-400" /> {log.loto_energy_source}</span>}
                {log.loto_lock_location && <span className="flex items-center gap-1"><Lock size={11} className="text-slate-400" /> {log.loto_lock_location}</span>}
                {log.loto_verified_by && <span className="flex items-center gap-1"><ShieldCheck size={11} className="text-slate-400" /> {log.loto_verified_by}</span>}
                {log.loto_removed_at
                  ? <span className="flex items-center gap-1 text-green-600"><Unlock size={11} /> Removed {formatDate(log.loto_removed_at)}</span>
                  : <span className="flex items-center gap-1 text-amber-600"><Lock size={11} /> Lockout active</span>}
              </div>
            </div>
          )}
          {log.hotwork_required && (
            <div className="bg-red-50 border border-red-100 px-3 py-2.5 rounded-lg">
              <div className="flex items-center gap-1.5 text-red-600 mb-2">
                <Flame size={14} />
                <span className="text-xs font-semibold">Hot Work Permit</span>
                {log.hotwork_permit_number && <span className="text-xs text-red-500 font-medium">#{log.hotwork_permit_number}</span>}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600 mb-2.5">
                {log.hotwork_fire_watch && <span className="flex items-center gap-1"><Shield size={11} className="text-slate-400" /> Fire Watch: {log.hotwork_fire_watch}</span>}
                {log.hotwork_duration_minutes && <span className="flex items-center gap-1"><Clock size={11} className="text-slate-400" /> {log.hotwork_duration_minutes} min post-work watch</span>}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {[
                  { key: 'hotwork_combustibles_clear', label: 'Combustibles clear' },
                  { key: 'hotwork_extinguisher_onsite', label: 'Extinguisher on-site' },
                  { key: 'hotwork_sprinklers_operational', label: 'Sprinklers operational' },
                  { key: 'hotwork_ventilation_adequate', label: 'Ventilation adequate' },
                  { key: 'hotwork_barriers_in_place', label: 'Barriers in place' },
                  { key: 'hotwork_adjacent_notified', label: 'Adjacent notified' },
                  { key: 'hotwork_work_area_clear', label: 'Work area cleared' },
                ].map(({ key, label }) => {
                  const checked = log[key as keyof MaintenanceLog] as boolean;
                  return (
                    <span key={key} className={`flex items-center gap-1 text-xs ${checked ? 'text-green-600' : 'text-red-500'}`}>
                      {checked ? '✓' : '✗'} {label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function EquipmentDetail({ equipment, onBack, onEquipmentUpdated }: Props) {
  const features = useFeatures();
  const [tab, setTab] = useState<'parts' | 'logs' | 'safety'>('parts');
  const [equipmentParts, setEquipmentParts] = useState<EquipmentPart[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([]);
  const [allParts, setAllParts] = useState<Part[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAssignPart, setShowAssignPart] = useState(false);
  const [showAddPart, setShowAddPart] = useState(false);
  const [showAddMaintenance, setShowAddMaintenance] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [showEditEquipment, setShowEditEquipment] = useState(false);
  const [expandedYears, setExpandedYears] = useState<Set<string>>(new Set());
  const [editingPartRowId, setEditingPartRowId] = useState<string | null>(null);
  const [editingCatalogPart, setEditingCatalogPart] = useState<Part | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [ep, logs, parts] = await Promise.all([
      fetchEquipmentParts(equipment.id),
      fetchMaintenanceLogs(equipment.id),
      fetchAllParts(),
    ]);
    setEquipmentParts(ep);
    setMaintenanceLogs(logs);
    setAllParts(parts);
    setLoading(false);
  }, [equipment.id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeletePart = async (id: string) => {
    if (!confirm('Remove this part from the equipment list?')) return;
    await deleteEquipmentPart(id);
    setEquipmentParts((prev) => prev.filter((p) => p.id !== id));
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  const lotoCount = maintenanceLogs.filter((l) => l.loto_required).length;
  const activeLogs = maintenanceLogs.filter((l) => !l.is_archived);
  const archivedLogs = maintenanceLogs.filter((l) => l.is_archived);
  const archivedByYear = archivedLogs.reduce<Record<string, MaintenanceLog[]>>((acc, log) => {
    const year = new Date(log.performed_at).getFullYear().toString();
    if (!acc[year]) acc[year] = [];
    acc[year].push(log);
    return acc;
  }, {});
  const archiveYears = Object.keys(archivedByYear).sort((a, b) => parseInt(b) - parseInt(a));

  const toggleYear = (year: string) =>
    setExpandedYears((prev) => {
      const next = new Set(prev);
      next.has(year) ? next.delete(year) : next.add(year);
      return next;
    });

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-100 px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <ChevronLeft size={16} /> Back to location
        </button>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-800">{equipment.name}</h1>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              {equipment.model && <span className="flex items-center gap-1 text-xs text-slate-500"><Tag size={12} /> Model: {equipment.model}</span>}
              {equipment.serial_number && <span className="text-xs text-slate-500">S/N: {equipment.serial_number}</span>}
              {equipment.description && <span className="text-xs text-slate-500">{equipment.description}</span>}
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => setShowEditEquipment(true)}
              className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
              <Pencil size={15} /> Edit
            </button>
            {features.qrCodes && (
              <button onClick={() => setShowQR(true)}
                className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                <QrCode size={15} /> QR Code
              </button>
            )}
            <button onClick={() => setShowAddMaintenance(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
              <Wrench size={15} /> Log Maintenance
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-1 px-6 pt-4 border-b border-slate-100 bg-white">
        {(['parts', 'logs', 'safety'] as const)
          .filter((t) => t !== 'safety' || features.safetyChecks)
          .map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}>
            {t === 'parts' ? <Package size={14} /> : t === 'logs' ? <Clock size={14} /> : <ShieldCheck size={14} />}
            {t === 'parts' ? `Parts List (${equipmentParts.length})` : t === 'logs' ? `Maintenance Log (${activeLogs.length})` : 'Safety Checklists'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : tab === 'safety' ? (
          <EquipmentSafetyTab equipment={equipment} />
        ) : tab === 'parts' ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-700">Required Parts</h2>
              <div className="flex gap-2">
                <button onClick={() => setShowAddPart(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors">
                  <Plus size={12} /> New Part
                </button>
                <button onClick={() => setShowAssignPart(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors">
                  <Plus size={12} /> Add from Catalog
                </button>
              </div>
            </div>
            {equipmentParts.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                <Package size={32} className="text-slate-300 mx-auto mb-2" />
                <p className="text-slate-500 font-medium">No parts assigned yet</p>
                <p className="text-sm text-slate-400 mt-1">Add parts from the catalog or create new ones</p>
              </div>
            ) : (
              <div className="space-y-2">
                {equipmentParts.map((ep) => {
                  const status = ep.part?.inspection_interval_days
                    ? getInspectionStatus(ep.part.inspection_interval_days, ep.last_inspected_at ?? null)
                    : null;
                  const isOverdue = status?.status === 'overdue';
                  const isDueSoon = status?.status === 'due-soon';
                  return (
                    <div
                      key={ep.id}
                      className={`bg-white rounded-xl border px-4 py-3 flex items-center gap-4 group hover:border-slate-200 transition-colors ${
                        isOverdue ? 'border-red-200 bg-red-50/40' : isDueSoon ? 'border-amber-200 bg-amber-50/30' : 'border-slate-100'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isOverdue ? 'bg-red-100' : isDueSoon ? 'bg-amber-100' : 'bg-blue-50'
                      }`}>
                        <Package size={16} className={isOverdue ? 'text-red-500' : isDueSoon ? 'text-amber-500' : 'text-blue-500'} />
                      </div>
                      {editingPartRowId === ep.id ? (
                        <EditPartRow
                          ep={ep}
                          onSaved={(updated) => {
                            setEquipmentParts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
                            setEditingPartRowId(null);
                          }}
                          onCancel={() => setEditingPartRowId(null)}
                        />
                      ) : (
                        <>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-800 text-sm">{ep.part?.name}</p>
                            <div className="flex flex-wrap gap-2 mt-0.5">
                              {ep.part?.part_number && <span className="text-xs text-slate-400">#{ep.part.part_number}</span>}
                              {ep.notes && <span className="text-xs text-slate-400">{ep.notes}</span>}
                              {ep.part?.description && <span className="text-xs text-slate-400 italic truncate">{ep.part.description}</span>}
                              {ep.last_inspected_at && ep.part?.inspection_interval_days ? (
                                <span className="text-xs text-slate-400">
                                  Last: {new Date(ep.last_inspected_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="text-center flex-shrink-0">
                            <p className="text-lg font-bold text-slate-700">{ep.quantity_needed}</p>
                            <p className="text-xs text-slate-400">{ep.part?.unit ?? 'each'}</p>
                          </div>
                          {ep.part?.inspection_interval_days ? (
                            <InspectionBadge
                              intervalDays={ep.part.inspection_interval_days}
                              lastInspectedAt={ep.last_inspected_at ?? null}
                            />
                          ) : null}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0">
                            {ep.part?.inspection_interval_days ? (
                              <button
                                onClick={async () => {
                                  try {
                                    const updated = await markEquipmentPartInspected(ep.id);
                                    setEquipmentParts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
                                  } catch { /* ignore */ }
                                }}
                                className="text-slate-400 hover:text-green-600 transition-colors p-1"
                                title="Mark as inspected now"
                              >
                                <CheckCircle2 size={14} />
                              </button>
                            ) : null}
                            <button
                              onClick={() => ep.part && setEditingCatalogPart(ep.part)}
                              className="text-slate-400 hover:text-blue-500 transition-colors p-1"
                              title="Edit catalog info"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              onClick={() => setEditingPartRowId(ep.id)}
                              className="text-slate-400 hover:text-green-600 transition-colors p-1"
                              title="Edit quantity & notes"
                            >
                              <Tag size={13} />
                            </button>
                            <button
                              onClick={() => handleDeletePart(ep.id)}
                              className="text-slate-300 hover:text-red-400 transition-colors p-1"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-700">Maintenance History</h2>
              <div className="flex gap-2">
                {lotoCount > 0 && (
                  <button onClick={() => exportLOTOForms(maintenanceLogs, equipment.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-orange-200 bg-orange-50 text-orange-700 text-xs font-medium rounded-lg hover:bg-orange-100 transition-colors">
                    <Download size={12} /> Export LOTO ({lotoCount})
                  </button>
                )}
                {maintenanceLogs.length > 0 && (
                  <button onClick={() => exportMaintenanceLogs(maintenanceLogs, equipment.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-green-200 bg-green-50 text-green-700 text-xs font-medium rounded-lg hover:bg-green-100 transition-colors">
                    <Download size={12} /> Export to Excel
                  </button>
                )}
                <button onClick={() => setShowAddMaintenance(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors">
                  <Plus size={12} /> Log Entry
                </button>
              </div>
            </div>

            {/* Auto-archive note */}
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-4">
              <Archive size={11} />
              Records older than 1 year are automatically moved to the archive
            </p>

            {activeLogs.length === 0 && archivedLogs.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                <Clock size={32} className="text-slate-300 mx-auto mb-2" />
                <p className="text-slate-500 font-medium">No maintenance records yet</p>
                <p className="text-sm text-slate-400 mt-1">Log the first maintenance entry for this equipment</p>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Active logs */}
                {activeLogs.length === 0 ? (
                  <div className="text-center py-8 bg-white rounded-xl border border-slate-100">
                    <Clock size={24} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-400 text-sm">No records in the past year</p>
                  </div>
                ) : (
                  activeLogs.map((log) => {
                    const isOpen = expandedLogId === log.id;
                    return (
                      <div key={log.id} className={`bg-white rounded-xl border transition-colors ${isOpen ? 'border-blue-200 shadow-sm' : 'border-slate-100 hover:border-slate-200'}`}>
                        <button
                          onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                          className="w-full flex items-center gap-3 px-4 py-3 text-left"
                        >
                          <div className="flex-1 flex items-center gap-2.5 flex-wrap min-w-0">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${MAINTENANCE_TYPE_COLORS[log.maintenance_type] ?? 'bg-slate-100 text-slate-600'}`}>
                              {log.maintenance_type}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-slate-500 flex-shrink-0">
                              <User size={11} /> {log.performed_by}
                            </span>
                            {log.notes && !isOpen && (
                              <span className="text-xs text-slate-400 truncate hidden sm:block">{log.notes}</span>
                            )}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {log.loto_required && <span className="text-xs bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded font-medium">LOTO</span>}
                              {log.hotwork_required && <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-medium">Hot Work</span>}
                              {log.confined_space_required && <span className="text-xs bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-medium">CS</span>}
                            </div>
                          </div>
                          <span className="flex items-center gap-1 text-xs text-slate-400 flex-shrink-0">
                            <Clock size={11} /> {formatDate(log.performed_at)}
                          </span>
                          {isOpen ? <ChevronUp size={15} className="text-slate-400 flex-shrink-0" /> : <ChevronDown size={15} className="text-slate-400 flex-shrink-0" />}
                        </button>
                        {isOpen && <LogExpandedBody log={log} equipmentName={equipment.name} formatDate={formatDate} />}
                      </div>
                    );
                  })
                )}

                {/* Archive folders by year */}
                {archiveYears.map((year) => {
                  const yearLogs = archivedByYear[year];
                  const isExpanded = expandedYears.has(year);
                  return (
                    <div key={year} className="mt-2">
                      <button
                        onClick={() => toggleYear(year)}
                        className="w-full flex items-center gap-2 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 transition-colors text-left"
                      >
                        <Archive size={14} className="text-slate-500 flex-shrink-0" />
                        <span className="text-sm font-semibold text-slate-600 flex-1">Archive — {year}</span>
                        <span className="text-xs text-slate-400 font-medium">{yearLogs.length} record{yearLogs.length !== 1 ? 's' : ''}</span>
                        {isExpanded
                          ? <ChevronUp size={14} className="text-slate-400" />
                          : <ChevronDown size={14} className="text-slate-400" />}
                      </button>
                      {isExpanded && (
                        <div className="mt-2 space-y-2 pl-2 border-l-2 border-slate-200">
                          {yearLogs.map((log) => {
                            const isOpen = expandedLogId === log.id;
                            return (
                              <div key={log.id} className={`bg-slate-50 rounded-xl border transition-colors opacity-80 ${isOpen ? 'border-slate-300 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}>
                                <button
                                  onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-left"
                                >
                                  <div className="flex-1 flex items-center gap-2.5 flex-wrap min-w-0">
                                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${MAINTENANCE_TYPE_COLORS[log.maintenance_type] ?? 'bg-slate-100 text-slate-600'}`}>
                                      {log.maintenance_type}
                                    </span>
                                    <span className="flex items-center gap-1 text-xs text-slate-500 flex-shrink-0">
                                      <User size={11} /> {log.performed_by}
                                    </span>
                                    <div className="flex items-center gap-1 flex-shrink-0">
                                      {log.loto_required && <span className="text-xs bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded font-medium">LOTO</span>}
                                      {log.hotwork_required && <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-medium">Hot Work</span>}
                                      {log.confined_space_required && <span className="text-xs bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-medium">CS</span>}
                                    </div>
                                  </div>
                                  <span className="flex items-center gap-1 text-xs text-slate-400 flex-shrink-0">
                                    <Clock size={11} /> {formatDate(log.performed_at)}
                                  </span>
                                  {isOpen ? <ChevronUp size={15} className="text-slate-400 flex-shrink-0" /> : <ChevronDown size={15} className="text-slate-400 flex-shrink-0" />}
                                </button>
                                {isOpen && <LogExpandedBody log={log} equipmentName={equipment.name} formatDate={formatDate} />}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {showQR && <QRCodeModal equipment={equipment} onClose={() => setShowQR(false)} />}
      {showAssignPart && (
        <AssignPartModal equipmentId={equipment.id} parts={allParts}
          onClose={() => setShowAssignPart(false)} onAssigned={loadData} />
      )}
      {showAddPart && (
        <AddPartModal onClose={() => setShowAddPart(false)}
          onAdded={(p) => { setAllParts((prev) => [...prev, p]); setShowAddPart(false); setShowAssignPart(true); }} />
      )}
      {editingCatalogPart && (
        <AddPartModal
          part={editingCatalogPart}
          onClose={() => setEditingCatalogPart(null)}
          onAdded={(updated) => {
            setAllParts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
            setEquipmentParts((prev) => prev.map((ep) =>
              ep.part_id === updated.id ? { ...ep, part: updated } : ep
            ));
            setEditingCatalogPart(null);
          }}
        />
      )}
      {showAddMaintenance && (
        <AddMaintenanceModal equipmentId={equipment.id} parts={allParts}
          onClose={() => setShowAddMaintenance(false)} onAdded={loadData} />
      )}
      {showEditEquipment && (
        <EquipmentModal locationId={equipment.location_id} equipment={equipment}
          onClose={() => setShowEditEquipment(false)}
          onSaved={(eq) => { onEquipmentUpdated(eq); setShowEditEquipment(false); }} />
      )}
    </div>
  );
}
