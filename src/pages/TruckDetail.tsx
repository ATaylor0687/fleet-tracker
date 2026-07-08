import { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft, QrCode, Pencil, Trash2, ClipboardCheck, CheckSquare,
  Square, AlertCircle, ChevronDown, ChevronUp, User, Calendar,
  CheckCircle2, XCircle, FileText, Plus, Loader2, Download, Archive,
  ArchiveRestore,
} from 'lucide-react';
import { fetchTruckInspections, insertTruckInspection, deletePoweredTruck, archiveTruckInspection } from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { PoweredTruck, TruckInspection, TruckChecklistItem } from '../lib/types';
import TruckQRModal from '../components/modals/TruckQRModal';
import AddTruckModal from '../components/modals/AddTruckModal';

interface Props {
  truck: PoweredTruck;
  onBack: () => void;
  onTruckUpdated: (truck: PoweredTruck) => void;
  onTruckDeleted: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  forklift: 'Forklift',
  wheel_loader: 'Wheel Loader',
  skid_steer: 'Skid Steer',
};

const TYPE_COLORS: Record<string, string> = {
  forklift: 'bg-amber-100 text-amber-700',
  wheel_loader: 'bg-blue-100 text-blue-700',
  skid_steer: 'bg-green-100 text-green-700',
};

const CHECKLIST_TEMPLATES: Record<string, string[]> = {
  forklift: [
    'Overhead guard in place and undamaged',
    'Mast, chains, and carriage assembly — no visible damage',
    'Forks: straight, no cracks, heel > 90% original thickness',
    'Fork latch pins secure',
    'Tires: adequate pressure, no cuts or damage',
    'Horn operational',
    'Headlights / warning light operational',
    'Service brakes operational',
    'Parking brake operational',
    'Steering responsive and smooth',
    'Battery charge / fuel level adequate',
    'Hydraulic fluid level OK (no leaks)',
    'Operator seat and seatbelt / restraint functional',
    'Fire extinguisher present and charged',
    'Warning labels and data plate legible',
    'No visible oil, hydraulic, or coolant leaks',
  ],
  wheel_loader: [
    'Engine oil level OK',
    'Coolant level OK',
    'Hydraulic fluid level OK',
    'Fuel level adequate',
    'Tires: condition and inflation OK',
    'Bucket and cutting edge — no cracks or damage',
    'Bucket pins and retainers secure',
    'Loader lift arms and linkage — no damage',
    'Headlights / work lights operational',
    'Horn operational',
    'Service brakes operational',
    'Parking brake operational',
    'Seatbelt functional',
    'ROPS / cab structure intact',
    'Mirrors clean and properly adjusted',
    'Fire extinguisher present and charged',
    'No visible oil, hydraulic, or coolant leaks',
  ],
  skid_steer: [
    'Engine oil level OK',
    'Coolant level OK',
    'Hydraulic fluid level OK',
    'Fuel level adequate',
    'Tires / tracks: condition OK',
    'Bucket / attachment secure and undamaged',
    'Lift arm stops / safety bar in place',
    'Door latch and lap bar / operator restraint functional',
    'Seatbelt functional',
    'Headlights operational',
    'Horn operational',
    'Brakes operational',
    'Auxiliary hydraulics functional (if equipped)',
    'ROPS intact',
    'Fire extinguisher present and charged',
    'No visible oil, hydraulic, or coolant leaks',
  ],
};

function buildChecklist(truckType: string): TruckChecklistItem[] {
  return (CHECKLIST_TEMPLATES[truckType] ?? []).map((label, i) => ({
    id: String(i + 1),
    label,
    checked: false,
  }));
}

function downloadXLS(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) =>
    String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

interface InspectionHistoryCardProps {
  inspection: TruckInspection;
  onArchiveToggle: (id: string, archived: boolean) => void;
}

function InspectionHistoryCard({ inspection, onArchiveToggle }: InspectionHistoryCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const checkedCount = inspection.checklist.filter((c) => c.checked).length;
  const totalCount = inspection.checklist.length;

  const formattedDate = new Date(inspection.inspection_date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });
  const formattedTime = new Date(inspection.created_at).toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit',
  });

  const handleArchive = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !inspection.is_archived;
    if (next && !confirm('Archive this inspection? It will be hidden from the main log but can be restored.')) return;
    setArchiving(true);
    try {
      await archiveTruckInspection(inspection.id, next);
      onArchiveToggle(inspection.id, next);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className={`rounded-xl border overflow-hidden transition-opacity ${
      inspection.is_archived ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-100'
    }`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-slate-50 transition-colors group"
      >
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
          inspection.is_archived ? 'bg-slate-100' : inspection.all_ok ? 'bg-green-100' : 'bg-amber-100'
        }`}>
          {inspection.is_archived
            ? <Archive size={15} className="text-slate-400" />
            : inspection.all_ok
              ? <CheckCircle2 size={16} className="text-green-600" />
              : <AlertCircle size={16} className="text-amber-500" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className={`font-semibold text-sm ${inspection.is_archived ? 'text-slate-400' : 'text-slate-800'}`}>
              {formattedDate}
            </p>
            {inspection.is_archived ? (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-400">
                Archived
              </span>
            ) : (
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                inspection.all_ok ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
              }`}>
                {inspection.all_ok ? 'All OK' : 'Discrepancy'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <p className="text-xs text-slate-400 flex items-center gap-1">
              <User size={10} />{inspection.driver_name}
            </p>
            <p className="text-xs text-slate-400">{formattedTime}</p>
            <p className="text-xs text-slate-400">{checkedCount}/{totalCount} items</p>
          </div>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={handleArchive}
            disabled={archiving}
            className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              inspection.is_archived
                ? 'text-slate-500 hover:text-teal-600 hover:bg-teal-50'
                : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
            }`}
            title={inspection.is_archived ? 'Restore' : 'Archive'}
          >
            {archiving
              ? <Loader2 size={12} className="animate-spin" />
              : inspection.is_archived
                ? <ArchiveRestore size={13} />
                : <Archive size={13} />}
            <span className="hidden sm:inline">{inspection.is_archived ? 'Restore' : 'Archive'}</span>
          </button>
        </div>
        {expanded ? <ChevronUp size={14} className="text-slate-400 flex-shrink-0" /> : <ChevronDown size={14} className="text-slate-400 flex-shrink-0" />}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {inspection.checklist.map((item) => (
              <div key={item.id} className="flex items-start gap-2">
                {item.checked
                  ? <CheckSquare size={14} className="text-green-500 flex-shrink-0 mt-0.5" />
                  : <XCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5" />}
                <span className={`text-xs ${item.checked ? 'text-slate-600' : 'text-red-600 font-medium'}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
          {inspection.discrepancy_notes && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-amber-700 mb-1 flex items-center gap-1">
                <FileText size={11} /> Discrepancy Notes
              </p>
              <p className="text-xs text-amber-800 whitespace-pre-wrap">{inspection.discrepancy_notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TruckDetail({ truck, onBack, onTruckUpdated, onTruckDeleted }: Props) {
  const { user, isAdmin } = useAuth();
  const [inspections, setInspections] = useState<TruckInspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQR, setShowQR] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Inspection form state
  const [inspecting, setInspecting] = useState(false);
  const [driverName, setDriverName] = useState('');
  const [checklist, setChecklist] = useState<TruckChecklistItem[]>([]);
  const [discrepancyNotes, setDiscrepancyNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const loadInspections = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchTruckInspections(truck.id, true); // always fetch all; we filter client-side
      setInspections(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [truck.id]);

  useEffect(() => { loadInspections(); }, [loadInspections]);

  const todayISO = new Date().toISOString().split('T')[0];
  const todayInspection = inspections.find((i) => i.inspection_date === todayISO && !i.is_archived);

  const activeInspections = inspections.filter((i) => !i.is_archived);
  const archivedInspections = inspections.filter((i) => i.is_archived);

  const handleArchiveToggle = (id: string, archived: boolean) => {
    setInspections((prev) => prev.map((i) => i.id === id ? { ...i, is_archived: archived } : i));
  };

  const handleStartInspection = () => {
    setChecklist(buildChecklist(truck.truck_type));
    setDriverName('');
    setDiscrepancyNotes('');
    setSubmitError('');
    setInspecting(true);
  };

  const toggleItem = (id: string) => {
    setChecklist((prev) => prev.map((c) => c.id === id ? { ...c, checked: !c.checked } : c));
  };

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim()) { setSubmitError('Driver name is required.'); return; }
    setSubmitting(true);
    setSubmitError('');
    try {
      const allOk = checklist.every((c) => c.checked) && !discrepancyNotes.trim();
      const record = await insertTruckInspection({
        truck_id: truck.id,
        inspection_date: todayISO,
        driver_name: driverName.trim(),
        checklist,
        discrepancy_notes: discrepancyNotes.trim(),
        all_ok: allOk,
        created_by: user?.id ?? null,
      });
      setInspections((prev) => [record, ...prev]);
      setInspecting(false);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit inspection');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete "${truck.name}"? All inspection history will also be deleted.`)) return;
    try {
      await deletePoweredTruck(truck.id);
      onTruckDeleted();
    } catch (err) {
      console.error(err);
    }
  };

  const handleExport = () => {
    const source = showArchived ? inspections : activeInspections;
    if (source.length === 0) return;

    // Derive checklist column headers from the first record
    const checklistLabels = source[0].checklist.map((c) => c.label);
    const headers = [
      'Date', 'Driver', 'Result', 'Items Passed', 'Items Total', 'Discrepancy Notes', 'Status',
      ...checklistLabels,
    ];

    const rows = source.map((insp) => {
      const date = new Date(insp.inspection_date + 'T12:00:00').toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
      });
      const passed = insp.checklist.filter((c) => c.checked).length;
      return [
        date,
        insp.driver_name,
        insp.all_ok ? 'All OK' : 'Discrepancy',
        passed,
        insp.checklist.length,
        insp.discrepancy_notes ?? '',
        insp.is_archived ? 'Archived' : 'Active',
        ...insp.checklist.map((c) => c.checked ? 'Pass' : 'Fail'),
      ];
    });

    const safeName = truck.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadXLS(`${safeName}_Inspection_Log`, headers, rows);
  };

  const checkedCount = checklist.filter((c) => c.checked).length;
  const uncheckedItems = checklist.filter((c) => !c.checked);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-6 py-4 flex-shrink-0">
        <button onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <ChevronLeft size={16} /> Back to Location
        </button>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-sm flex-shrink-0">
              <span className="text-2xl">
                {truck.truck_type === 'forklift' ? '🚜' : truck.truck_type === 'wheel_loader' ? '🏗️' : '🚧'}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800">{truck.name}</h1>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${TYPE_COLORS[truck.truck_type]}`}>
                  {TYPE_LABELS[truck.truck_type]}
                </span>
              </div>
              <div className="flex flex-wrap gap-3 mt-1">
                {truck.make && <span className="text-xs text-slate-400">Make: {truck.make}</span>}
                {truck.model && <span className="text-xs text-slate-400">Model: {truck.model}</span>}
                {truck.serial_number && <span className="text-xs text-slate-400">S/N: {truck.serial_number}</span>}
                {truck.year && <span className="text-xs text-slate-400">Year: {truck.year}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => setShowQR(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors">
              <QrCode size={13} /> QR Code
            </button>
            {isAdmin && (
              <>
                <button onClick={() => setShowEdit(true)}
                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                  <Pencil size={14} />
                </button>
                <button onClick={handleDelete}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50 space-y-5">

        {/* Today's inspection callout */}
        {!inspecting && (
          <div className={`rounded-xl border p-4 flex items-center gap-4 ${
            todayInspection
              ? todayInspection.all_ok
                ? 'bg-green-50 border-green-200'
                : 'bg-amber-50 border-amber-200'
              : 'bg-white border-slate-200'
          }`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              todayInspection
                ? todayInspection.all_ok ? 'bg-green-100' : 'bg-amber-100'
                : 'bg-slate-100'
            }`}>
              {todayInspection
                ? todayInspection.all_ok
                  ? <CheckCircle2 size={20} className="text-green-600" />
                  : <AlertCircle size={20} className="text-amber-500" />
                : <ClipboardCheck size={20} className="text-slate-400" />}
            </div>
            <div className="flex-1">
              <p className="font-semibold text-sm text-slate-800">
                {todayInspection
                  ? `Today's inspection completed by ${todayInspection.driver_name}`
                  : "Today's pre-use inspection not yet completed"}
              </p>
              {todayInspection && !todayInspection.all_ok && (
                <p className="text-xs text-amber-600 mt-0.5">Discrepancies noted — review before use</p>
              )}
              {!todayInspection && (
                <p className="text-xs text-slate-400 mt-0.5">Complete the checklist before operating this vehicle</p>
              )}
            </div>
            {!todayInspection && (
              <button onClick={handleStartInspection}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 transition-colors flex-shrink-0 shadow-sm">
                <Plus size={14} /> Start Inspection
              </button>
            )}
            {todayInspection && (
              <button onClick={handleStartInspection}
                className="flex items-center gap-2 px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-white transition-colors flex-shrink-0">
                <Plus size={12} /> New Entry
              </button>
            )}
          </div>
        )}

        {/* Inspection form */}
        {inspecting && (
          <form onSubmit={handleSubmitInspection}
            className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-amber-500 px-5 py-3 flex items-center justify-between">
              <div>
                <p className="font-bold text-white text-sm">Daily Pre-Use Inspection</p>
                <p className="text-amber-100 text-xs mt-0.5 flex items-center gap-1">
                  <Calendar size={10} />
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
              <span className="text-amber-100 text-sm font-medium">
                {checkedCount}/{checklist.length} checked
              </span>
            </div>

            <div className="p-5 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <User size={14} className="text-amber-500" />
                  Driver Name *
                </label>
                <input
                  autoFocus
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Full name of operator"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">
                  Pre-Use Checklist
                  {uncheckedItems.length > 0 && (
                    <span className="ml-2 text-xs font-medium text-slate-400">
                      ({uncheckedItems.length} remaining)
                    </span>
                  )}
                </p>
                <div className="space-y-2">
                  {checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                        item.checked
                          ? 'bg-green-50 border-green-200'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => toggleItem(item.id)}
                          className="sr-only"
                        />
                        {item.checked
                          ? <CheckSquare size={18} className="text-green-500" />
                          : <Square size={18} className="text-slate-300" />}
                      </div>
                      <span className={`text-sm ${item.checked ? 'text-green-700' : 'text-slate-700'}`}>
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
                {checkedCount < checklist.length && (
                  <button
                    type="button"
                    onClick={() => setChecklist((prev) => prev.map((c) => ({ ...c, checked: true })))}
                    className="mt-3 w-full py-2 text-xs font-medium text-slate-500 border border-dashed border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-700 transition-colors"
                  >
                    Mark all items OK
                  </button>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <FileText size={14} className="text-amber-500" />
                  Discrepancy / Damage Notes
                  <span className="text-xs font-normal text-slate-400 ml-1">(required if any item is not OK)</span>
                </label>
                <textarea
                  value={discrepancyNotes}
                  onChange={(e) => setDiscrepancyNotes(e.target.value)}
                  placeholder="Describe any issues, damage, or items that need attention..."
                  rows={3}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                />
                {uncheckedItems.length > 0 && !discrepancyNotes.trim() && (
                  <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                    <AlertCircle size={11} />
                    {uncheckedItems.length} item{uncheckedItems.length > 1 ? 's' : ''} not checked — please describe the issue above
                  </p>
                )}
              </div>

              {submitError && (
                <p className="text-sm text-red-500 flex items-center gap-1.5">
                  <AlertCircle size={13} />{submitError}
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setInspecting(false)}
                  className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !driverName.trim() || (uncheckedItems.length > 0 && !discrepancyNotes.trim())}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 text-white text-sm font-semibold rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors"
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  {submitting ? 'Submitting...' : 'Submit Inspection'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Inspection history */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">
                Inspection History
              </h2>
              <span className="text-xs bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded-full">
                {activeInspections.length} active
              </span>
            </div>
            <div className="flex items-center gap-2">
              {inspections.length > 0 && (
                <button
                  onClick={handleExport}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors shadow-sm"
                >
                  <Download size={12} /> Export to Excel
                </button>
              )}
            </div>
          </div>

          {/* Auto-archive note */}
          <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-3">
            <Archive size={11} />
            Inspections older than 30 days are automatically moved to the archive
          </p>

          {loading ? (
            <div className="flex items-center justify-center h-24">
              <Loader2 size={20} className="text-slate-400 animate-spin" />
            </div>
          ) : (
            <>
              {/* Active inspections */}
              {activeInspections.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-slate-100">
                  <ClipboardCheck size={28} className="text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-500 font-medium text-sm">No inspections recorded yet</p>
                  <p className="text-xs text-slate-400 mt-1">Complete the first daily inspection above</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeInspections.map((insp) => (
                    <InspectionHistoryCard
                      key={insp.id}
                      inspection={insp}
                      onArchiveToggle={handleArchiveToggle}
                    />
                  ))}
                </div>
              )}

              {/* Archive folder */}
              {archivedInspections.length > 0 && (
                <div className="mt-4">
                  <button
                    onClick={() => setShowArchived((v) => !v)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 transition-colors text-left"
                  >
                    <Archive size={14} className="text-slate-500 flex-shrink-0" />
                    <span className="text-sm font-semibold text-slate-600 flex-1">Archive</span>
                    <span className="text-xs text-slate-400 font-medium">{archivedInspections.length} record{archivedInspections.length !== 1 ? 's' : ''}</span>
                    {showArchived
                      ? <ChevronUp size={14} className="text-slate-400" />
                      : <ChevronDown size={14} className="text-slate-400" />}
                  </button>

                  {showArchived && (
                    <div className="mt-2 space-y-2 pl-2 border-l-2 border-slate-200">
                      {archivedInspections.map((insp) => (
                        <InspectionHistoryCard
                          key={insp.id}
                          inspection={insp}
                          onArchiveToggle={handleArchiveToggle}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showQR && <TruckQRModal truck={truck} onClose={() => setShowQR(false)} />}
      {showEdit && (
        <AddTruckModal
          locationId={truck.location_id}
          companyId={truck.company_id}
          truck={truck}
          onClose={() => setShowEdit(false)}
          onSaved={(updated) => { onTruckUpdated(updated); setShowEdit(false); }}
        />
      )}
    </div>
  );
}
