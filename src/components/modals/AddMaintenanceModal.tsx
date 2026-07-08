import { useState } from 'react';
import { Plus, Trash2, Lock, ShieldCheck, Flame, Clock, Shield, Zap, AlertTriangle, Wind, CheckSquare } from 'lucide-react';
import ModalBase from './ModalBase';
import { insertMaintenanceLog } from '../../lib/queries';
import type { ChecklistItem, AtmosphericReading, ConfinedSpaceWorksheet, Part } from '../../lib/types';

interface Props {
  equipmentId: string;
  parts: Part[];
  onClose: () => void;
  onAdded: () => void;
}

interface PartEntry { part_id: string; quantity_used: number; }

const ENERGY_SOURCES = [
  'Electrical', 'Pneumatic', 'Hydraulic', 'Thermal/Steam',
  'Mechanical/Gravity', 'Chemical', 'Natural Gas', 'Stored Energy', 'Other',
];

const HOTWORK_CHECKS = [
  { key: 'hotwork_combustibles_clear',     label: 'Area clear of combustible/flammable materials within 35 ft' },
  { key: 'hotwork_extinguisher_onsite',    label: 'Fire extinguisher present and charged at work site' },
  { key: 'hotwork_sprinklers_operational', label: 'Sprinkler system operational and not impaired' },
  { key: 'hotwork_ventilation_adequate',   label: 'Adequate ventilation confirmed for enclosed spaces' },
  { key: 'hotwork_barriers_in_place',      label: 'Spark/fire barriers and protective covers in place' },
  { key: 'hotwork_adjacent_notified',      label: 'Adjacent departments/workers notified of hot work' },
  { key: 'hotwork_work_area_clear',        label: 'Work area inspected and cleared by authorized person' },
] as const;

const DEFAULT_PRE_ENTRY: ChecklistItem[] = [
  { id: 'pe1', label: 'Work authorization obtained', checked: false, isCustom: false },
  { id: 'pe2', label: 'All energy sources isolated (LOTO applied)', checked: false, isCustom: false },
  { id: 'pe3', label: 'Ventilation equipment in place and operating', checked: false, isCustom: false },
  { id: 'pe4', label: 'Atmospheric testing completed and acceptable (O2 19.5-23.5%, LEL <10%)', checked: false, isCustom: false },
  { id: 'pe5', label: 'Rescue equipment staged at entry point', checked: false, isCustom: false },
  { id: 'pe6', label: 'Communication system established with attendant', checked: false, isCustom: false },
  { id: 'pe7', label: 'All entrants briefed on hazards and emergency procedures', checked: false, isCustom: false },
  { id: 'pe8', label: 'Non-sparking tools verified (if required)', checked: false, isCustom: false },
];

const DEFAULT_PPE: ChecklistItem[] = [
  { id: 'pp1', label: 'Full-face respirator or SCBA', checked: false, isCustom: false },
  { id: 'pp2', label: 'Safety harness with lifeline attached', checked: false, isCustom: false },
  { id: 'pp3', label: 'Chemical/puncture resistant gloves', checked: false, isCustom: false },
  { id: 'pp4', label: 'Safety boots (non-slip, steel toe)', checked: false, isCustom: false },
  { id: 'pp5', label: 'Hard hat', checked: false, isCustom: false },
  { id: 'pp6', label: 'High-visibility vest', checked: false, isCustom: false },
  { id: 'pp7', label: 'Calibrated gas detector (personal)', checked: false, isCustom: false },
];

const DEFAULT_HAZARDS: ChecklistItem[] = [
  { id: 'hz1', label: 'Oxygen deficiency/enrichment potential', checked: false, isCustom: false },
  { id: 'hz2', label: 'Flammable/explosive atmosphere', checked: false, isCustom: false },
  { id: 'hz3', label: 'Toxic gases or vapors', checked: false, isCustom: false },
  { id: 'hz4', label: 'Engulfment hazard (grain, liquid, etc.)', checked: false, isCustom: false },
  { id: 'hz5', label: 'Mechanical hazard (rotating/moving equipment)', checked: false, isCustom: false },
  { id: 'hz6', label: 'Thermal hazard (hot/cold surfaces)', checked: false, isCustom: false },
];

function uid() { return Math.random().toString(36).slice(2); }

function ChecklistSection({
  title, items, onChange,
}: {
  title: string;
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
}) {
  const [newLabel, setNewLabel] = useState('');
  const checkedCount = items.filter((i) => i.checked).length;

  const toggle = (id: string) =>
    onChange(items.map((i) => i.id === id ? { ...i, checked: !i.checked } : i));

  const addCustom = () => {
    if (!newLabel.trim()) return;
    onChange([...items, { id: uid(), label: newLabel.trim(), checked: false, isCustom: true }]);
    setNewLabel('');
  };

  const remove = (id: string) => onChange(items.filter((i) => i.id !== id));

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between bg-slate-100 px-3 py-2">
        <p className="text-xs font-semibold text-slate-600">{title}</p>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
          checkedCount === items.length && items.length > 0 ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-500'
        }`}>{checkedCount}/{items.length}</span>
      </div>
      <div className="divide-y divide-slate-50 bg-white">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-2 px-3 py-2 hover:bg-slate-50 group">
            <input type="checkbox" checked={item.checked} onChange={() => toggle(item.id)}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 flex-shrink-0 cursor-pointer" />
            <span className={`text-xs flex-1 leading-relaxed ${item.checked ? 'line-through text-slate-400' : 'text-slate-700'}`}>
              {item.label}
            </span>
            {item.isCustom && (
              <button type="button" onClick={() => remove(item.id)}
                className="text-slate-300 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0">
                <Trash2 size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2 p-2 bg-slate-50 border-t border-slate-100">
        <input type="text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())}
          className="flex-1 text-xs border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
          placeholder="Add custom item..." />
        <button type="button" onClick={addCustom} disabled={!newLabel.trim()}
          className="px-2 py-1.5 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 disabled:opacity-40 transition-colors">
          <Plus size={12} />
        </button>
      </div>
    </div>
  );
}

export default function AddMaintenanceModal({ equipmentId, parts, onClose, onAdded }: Props) {
  const [form, setForm] = useState({
    performed_by: '',
    maintenance_type: 'Preventive',
    notes: '',
    performed_at: new Date().toISOString().slice(0, 16),
  });

  const [loto, setLoto] = useState({ required: false, device_id: '', energy_source: '', lock_location: '', verified_by: '', removed_at: '' });
  const [hotwork, setHotwork] = useState({
    required: false, permit_number: '', fire_watch: '', duration_minutes: 30,
    combustibles_clear: false, extinguisher_onsite: false, sprinklers_operational: false,
    ventilation_adequate: false, barriers_in_place: false, adjacent_notified: false, work_area_clear: false,
  });

  const [cs, setCs] = useState({
    required: false,
    permit_number: '', space_name: '', work_description: '', entry_supervisor: '',
    authorized_entrants: '', attendant: '', valid_until: '', notes: '',
  });
  const [csAtmo, setCsAtmo] = useState<AtmosphericReading[]>([
    { id: uid(), time: '', o2: '', lel: '', co: '', h2s: '', tested_by: '' },
  ]);
  const [csPreEntry, setCsPreEntry] = useState<ChecklistItem[]>(DEFAULT_PRE_ENTRY.map((i) => ({ ...i })));
  const [csPPE, setCsPPE] = useState<ChecklistItem[]>(DEFAULT_PPE.map((i) => ({ ...i })));
  const [csHazards, setCsHazards] = useState<ChecklistItem[]>(DEFAULT_HAZARDS.map((i) => ({ ...i })));

  const [partsUsed, setPartsUsed] = useState<PartEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const maintenanceTypes = ['Preventive', 'Corrective', 'Inspection', 'Lubrication', 'Replacement', 'Calibration', 'Emergency', 'Other'];

  const addAtmoRow = () => setCsAtmo([...csAtmo, { id: uid(), time: '', o2: '', lel: '', co: '', h2s: '', tested_by: '' }]);
  const removeAtmoRow = (id: string) => setCsAtmo(csAtmo.filter((r) => r.id !== id));
  const updateAtmoRow = (id: string, field: keyof AtmosphericReading, value: string) =>
    setCsAtmo(csAtmo.map((r) => r.id === id ? { ...r, [field]: value } : r));

  const addPartEntry = () => setPartsUsed([...partsUsed, { part_id: '', quantity_used: 1 }]);
  const removePartEntry = (i: number) => setPartsUsed(partsUsed.filter((_, idx) => idx !== i));
  const updatePartEntry = (i: number, field: keyof PartEntry, value: string | number) =>
    setPartsUsed(partsUsed.map((p, idx) => idx === i ? { ...p, [field]: value } : p));

  const hotworkChecksComplete = !hotwork.required || HOTWORK_CHECKS.every(({ key }) =>
    hotwork[key.replace('hotwork_', '') as keyof typeof hotwork] as boolean
  );
  const hwCheckedCount = HOTWORK_CHECKS.filter(({ key }) => hotwork[key.replace('hotwork_', '') as keyof typeof hotwork]).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.performed_by.trim()) return;
    setLoading(true);
    setError('');
    try {
      const validParts = partsUsed.filter((p) => p.part_id);

      let worksheet: Omit<ConfinedSpaceWorksheet, 'id' | 'maintenance_log_id' | 'created_at'> | null = null;
      if (cs.required) {
        worksheet = {
          permit_number: cs.permit_number || null,
          space_name: cs.space_name || null,
          work_description: cs.work_description || null,
          entry_supervisor: cs.entry_supervisor || null,
          authorized_entrants: cs.authorized_entrants || null,
          attendant: cs.attendant || null,
          valid_until: cs.valid_until ? new Date(cs.valid_until).toISOString() : null,
          atmospheric_readings: csAtmo,
          pre_entry_checklist: csPreEntry,
          ppe_checklist: csPPE,
          additional_hazards: csHazards,
          notes: cs.notes || null,
        };
      }

      await insertMaintenanceLog(
        {
          ...form,
          equipment_id: equipmentId,
          performed_at: new Date(form.performed_at).toISOString(),
          confined_space_required: cs.required,
          loto_required: loto.required,
          loto_device_id: loto.required ? loto.device_id || null : null,
          loto_energy_source: loto.required ? loto.energy_source || null : null,
          loto_lock_location: loto.required ? loto.lock_location || null : null,
          loto_verified_by: loto.required ? loto.verified_by || null : null,
          loto_removed_at: loto.required && loto.removed_at ? new Date(loto.removed_at).toISOString() : null,
          hotwork_required: hotwork.required,
          hotwork_permit_number: hotwork.required ? hotwork.permit_number || null : null,
          hotwork_fire_watch: hotwork.required ? hotwork.fire_watch || null : null,
          hotwork_duration_minutes: hotwork.required ? hotwork.duration_minutes || null : null,
          hotwork_combustibles_clear: hotwork.required ? hotwork.combustibles_clear : false,
          hotwork_extinguisher_onsite: hotwork.required ? hotwork.extinguisher_onsite : false,
          hotwork_sprinklers_operational: hotwork.required ? hotwork.sprinklers_operational : false,
          hotwork_ventilation_adequate: hotwork.required ? hotwork.ventilation_adequate : false,
          hotwork_barriers_in_place: hotwork.required ? hotwork.barriers_in_place : false,
          hotwork_adjacent_notified: hotwork.required ? hotwork.adjacent_notified : false,
          hotwork_work_area_clear: hotwork.required ? hotwork.work_area_clear : false,
        },
        validParts,
        worksheet
      );
      onAdded();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to log maintenance');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title="Log Maintenance" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Performed By *</label>
            <input className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Technician name" value={form.performed_by}
              onChange={(e) => setForm({ ...form, performed_by: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
            <select className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.maintenance_type} onChange={(e) => setForm({ ...form, maintenance_type: e.target.value })}>
              {maintenanceTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Date &amp; Time</label>
          <input type="datetime-local" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={form.performed_at} onChange={(e) => setForm({ ...form, performed_at: e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
          <textarea className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={3} placeholder="Describe work performed, observations, next steps..."
            value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>

        {/* CONFINED SPACE */}
        <div className="border border-blue-200 rounded-lg p-3 bg-blue-50/40">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" checked={cs.required} onChange={(e) => setCs({ ...cs, required: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
              <Wind size={15} className={`transition-colors ${cs.required ? 'text-blue-600' : 'text-slate-400 group-hover:text-blue-400'}`} />
              <span className="text-sm font-medium text-slate-700">Confined Space Entry Permit</span>
            </label>

            {cs.required && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">Permit Number</label>
                    <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="CS-2024-001" value={cs.permit_number} onChange={(e) => setCs({ ...cs, permit_number: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">Permit Valid Until</label>
                    <input type="datetime-local" className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={cs.valid_until} onChange={(e) => setCs({ ...cs, valid_until: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Space Name / ID</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Grain bin #3, Tank B-12" value={cs.space_name} onChange={(e) => setCs({ ...cs, space_name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Work to be Performed</label>
                  <textarea className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    rows={2} placeholder="Describe the work to be performed inside the confined space"
                    value={cs.work_description} onChange={(e) => setCs({ ...cs, work_description: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">Entry Supervisor</label>
                    <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Supervisor name" value={cs.entry_supervisor} onChange={(e) => setCs({ ...cs, entry_supervisor: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-0.5">Attendant (Outside)</label>
                    <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Attendant name" value={cs.attendant} onChange={(e) => setCs({ ...cs, attendant: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Authorized Entrants</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Names separated by commas" value={cs.authorized_entrants} onChange={(e) => setCs({ ...cs, authorized_entrants: e.target.value })} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-600">Atmospheric Readings</label>
                    <button type="button" onClick={addAtmoRow} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
                      <Plus size={11} /> Add Reading
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                      <thead className="bg-slate-100">
                        <tr>
                          {['Time', 'O2 %', 'LEL %', 'CO ppm', 'H2S ppm', 'Tested By', ''].map((h) => (
                            <th key={h} className="px-2 py-1.5 text-left font-semibold text-slate-500 whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {csAtmo.map((row) => (
                          <tr key={row.id}>
                            {(['time', 'o2', 'lel', 'co', 'h2s', 'tested_by'] as const).map((field) => (
                              <td key={field} className="px-1 py-1">
                                <input
                                  className="w-full border border-slate-200 rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  value={row[field]}
                                  onChange={(e) => updateAtmoRow(row.id, field, e.target.value)}
                                  placeholder={field === 'time' ? 'HH:MM' : field === 'tested_by' ? 'Name' : '0.0'}
                                />
                              </td>
                            ))}
                            <td className="px-1 py-1">
                              {csAtmo.length > 1 && (
                                <button type="button" onClick={() => removeAtmoRow(row.id)} className="text-slate-300 hover:text-red-400">
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Acceptable: O2 19.5-23.5%, LEL &lt;10%, CO &lt;25ppm, H2S &lt;1ppm</p>
                </div>
                <ChecklistSection title="Identified Hazards" items={csHazards} onChange={setCsHazards} />
                <ChecklistSection title="Pre-Entry Checklist" items={csPreEntry} onChange={setCsPreEntry} />
                <ChecklistSection title="PPE / Equipment Checklist" items={csPPE} onChange={setCsPPE} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Additional Notes</label>
                  <textarea className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    rows={2} placeholder="Any additional notes or special precautions"
                    value={cs.notes} onChange={(e) => setCs({ ...cs, notes: e.target.value })} />
                </div>
              </div>
            )}
          </div>

        {/* LOTO */}
        <div className="border border-orange-200 rounded-lg p-3 bg-orange-50/50">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input type="checkbox" checked={loto.required} onChange={(e) => setLoto({ ...loto, required: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500" />
            <Lock size={15} className={`transition-colors ${loto.required ? 'text-orange-600' : 'text-slate-400 group-hover:text-orange-400'}`} />
            <span className="text-sm font-medium text-slate-700">Lock-Out Tag-Out (LOTO) Required</span>
          </label>
          {loto.required && (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Lock/Tag Device ID</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="e.g., LOCK-042" value={loto.device_id} onChange={(e) => setLoto({ ...loto, device_id: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5 flex items-center gap-1"><ShieldCheck size={11} /> Verified By</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="Supervisor name" value={loto.verified_by} onChange={(e) => setLoto({ ...loto, verified_by: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5 flex items-center gap-1"><Zap size={11} /> Energy Source</label>
                <select className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                  value={loto.energy_source} onChange={(e) => setLoto({ ...loto, energy_source: e.target.value })}>
                  <option value="">-- Select energy source --</option>
                  {ENERGY_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5 flex items-center gap-1"><Lock size={11} /> Lock Location</label>
                <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="e.g., Main breaker panel, Valve B-12" value={loto.lock_location} onChange={(e) => setLoto({ ...loto, lock_location: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Lockout Removed At (optional)</label>
                <input type="datetime-local" className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  value={loto.removed_at} onChange={(e) => setLoto({ ...loto, removed_at: e.target.value })} />
                <p className="text-xs text-slate-400 mt-0.5">Leave blank if lockout is still active</p>
              </div>
            </div>
          )}
        </div>

        {/* HOT WORK */}
        <div className="border border-red-200 rounded-lg p-3 bg-red-50/50">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input type="checkbox" checked={hotwork.required} onChange={(e) => setHotwork({ ...hotwork, required: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-500" />
            <Flame size={15} className={`transition-colors ${hotwork.required ? 'text-red-600' : 'text-slate-400 group-hover:text-red-400'}`} />
            <span className="text-sm font-medium text-slate-700">Hot Work Permit Required</span>
          </label>
          {hotwork.required && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5">Permit Number</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    placeholder="e.g., HW-2024-042" value={hotwork.permit_number} onChange={(e) => setHotwork({ ...hotwork, permit_number: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-0.5 flex items-center gap-1"><Shield size={11} /> Fire Watch Person</label>
                  <input className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    placeholder="Assigned fire watch" value={hotwork.fire_watch} onChange={(e) => setHotwork({ ...hotwork, fire_watch: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5 flex items-center gap-1"><Clock size={11} /> Post-Work Fire Watch Duration (min)</label>
                <input type="number" min={30} step={15} className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={hotwork.duration_minutes} onChange={(e) => setHotwork({ ...hotwork, duration_minutes: parseInt(e.target.value) || 30 })} />
              </div>
              <div className="border border-red-200 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between bg-red-100 px-3 py-2">
                  <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5"><AlertTriangle size={12} /> Area Clearance Checklist</p>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${hwCheckedCount === HOTWORK_CHECKS.length ? 'bg-green-100 text-green-700' : 'bg-red-200 text-red-700'}`}>
                    {hwCheckedCount}/{HOTWORK_CHECKS.length}
                  </span>
                </div>
                <div className="divide-y divide-red-100 bg-white">
                  {HOTWORK_CHECKS.map(({ key, label }) => {
                    const stateKey = key.replace('hotwork_', '') as keyof typeof hotwork;
                    return (
                      <label key={key} className="flex items-start gap-2.5 px-3 py-2.5 cursor-pointer hover:bg-red-50 transition-colors">
                        <input type="checkbox" checked={hotwork[stateKey] as boolean} onChange={(e) => setHotwork({ ...hotwork, [stateKey]: e.target.checked })}
                          className="w-4 h-4 mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-500 flex-shrink-0" />
                        <span className={`text-xs leading-relaxed ${hotwork[stateKey] ? 'text-slate-500 line-through' : 'text-slate-700'}`}>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              {!hotworkChecksComplete && (
                <p className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <AlertTriangle size={13} /> All area checks should be completed before proceeding with hot work.
                </p>
              )}
            </div>
          )}
        </div>

        {/* PARTS USED */}
        <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-slate-700">Parts Used</label>
              {parts.length > 0 && (
                <button type="button" onClick={addPartEntry} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
                  <Plus size={13} /> Add Part
                </button>
              )}
            </div>
            {partsUsed.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No parts logged yet.</p>
            ) : (
              <div className="space-y-2">
                {partsUsed.map((entry, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={entry.part_id} onChange={(e) => updatePartEntry(i, 'part_id', e.target.value)}>
                      <option value="">-- Select part --</option>
                      {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input type="number" min={1} className="w-20 border border-slate-200 rounded-lg px-2 py-1.5 text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                      value={entry.quantity_used} onChange={(e) => updatePartEntry(i, 'quantity_used', parseInt(e.target.value) || 1)} />
                    <button type="button" onClick={() => removePartEntry(i)} className="text-slate-400 hover:text-red-500 transition-colors">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Saving...' : 'Log Maintenance'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
