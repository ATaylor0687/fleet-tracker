import { useEffect, useState, useCallback } from 'react';
import {
  ChevronLeft, FlaskConical, Plus, Pencil, Trash2, Archive, ArchiveRestore,
  Calendar, CheckCircle, XCircle, Wrench, ClipboardList, Loader2, AlertCircle,
} from 'lucide-react';
import {
  fetchNh3MaintenanceLogs, insertNh3MaintenanceLog, archiveNh3MaintenanceLog,
  deleteNh3Tank,
} from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { Nh3MaintenanceLog, Nh3Tank } from '../lib/types';
import AddNh3TankModal from '../components/modals/AddNh3TankModal';

interface Props {
  tank: Nh3Tank;
  onBack: () => void;
  onTankUpdated: (tank: Nh3Tank) => void;
  onTankDeleted: () => void;
}

const MAINTENANCE_TYPES = [
  'General Inspection', 'Valve Replacement', 'Valve Check', 'Bearing Service',
  'Tire Service', 'Paint / Coating', 'Leak Repair', 'Pressure Test',
  'Safety Check', 'Winterization', 'Other',
];

function LogForm({ tankId, onSaved, onCancel }: {
  tankId: string;
  onSaved: (log: Nh3MaintenanceLog) => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    performed_by: '',
    maintenance_type: MAINTENANCE_TYPES[0],
    notes: '',
    performed_at: new Date().toISOString().slice(0, 16),
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (field: string, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.performed_by.trim()) return;
    setLoading(true);
    setError('');
    try {
      const log = await insertNh3MaintenanceLog({
        tank_id: tankId,
        performed_by: form.performed_by.trim(),
        maintenance_type: form.maintenance_type,
        notes: form.notes.trim(),
        performed_at: new Date(form.performed_at).toISOString(),
        created_by: user?.id ?? null,
      });
      onSaved(log);
      onCancel();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save log');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">New Maintenance Entry</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Performed By *</label>
          <input
            value={form.performed_by}
            onChange={(e) => set('performed_by', e.target.value)}
            placeholder="Technician name"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
            required
            autoFocus
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
          <select
            value={form.maintenance_type}
            onChange={(e) => set('maintenance_type', e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            {MAINTENANCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Date / Time</label>
          <input
            type="datetime-local"
            value={form.performed_at}
            onChange={(e) => set('performed_at', e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Notes</label>
          <input
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Optional details..."
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
          />
        </div>
      </div>
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={loading || !form.performed_by.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          Add Entry
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Nh3TankDetail({ tank: initialTank, onBack, onTankUpdated, onTankDeleted }: Props) {
  const { isAdmin } = useAuth();
  const [tank, setTank] = useState(initialTank);
  const [logs, setLogs] = useState<Nh3MaintenanceLog[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAddLog, setShowAddLog] = useState(false);
  const [showEditTank, setShowEditTank] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNh3MaintenanceLogs(tank.id, showArchived);
      setLogs(data);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, [tank.id, showArchived]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleArchiveLog = async (log: Nh3MaintenanceLog) => {
    await archiveNh3MaintenanceLog(log.id, !log.is_archived);
    await loadLogs();
  };

  const handleDeleteTank = async () => {
    if (!confirm(`Delete "${tank.name}"? All maintenance logs will also be deleted.`)) return;
    await deleteNh3Tank(tank.id);
    onTankDeleted();
  };

  const formatDate = (d: string | null) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatDateTime = (d: string) =>
    new Date(d).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <ChevronLeft size={16} /> Back to Location
        </button>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            {tank.image_url ? (
              <img src={tank.image_url} alt={tank.name} className="w-16 h-16 rounded-xl object-cover border border-slate-100 shadow-sm flex-shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                <FlaskConical size={28} className="text-white" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-800">{tank.name}</h1>
                {tank.tank_number && (
                  <span className="text-xs font-mono bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">#{tank.tank_number}</span>
                )}
              </div>
              <div className="flex items-center gap-4 mt-1 flex-wrap">
                {tank.size_gallons != null && (
                  <span className="text-sm text-slate-500">{tank.size_gallons.toLocaleString()} gal</span>
                )}
                <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                  tank.is_painted
                    ? 'bg-green-100 text-green-700'
                    : 'bg-slate-100 text-slate-500'
                }`}>
                  {tank.is_painted ? <CheckCircle size={10} /> : <XCircle size={10} />}
                  {tank.is_painted ? 'Painted' : 'Not painted'}
                </span>
              </div>
            </div>
          </div>
          {isAdmin && (
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setShowEditTank(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Pencil size={12} /> Edit
              </button>
              <button
                onClick={handleDeleteTank}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 text-xs font-medium rounded-lg hover:bg-red-50 transition-colors"
              >
                <Trash2 size={12} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50 space-y-4">
        {/* Info cards */}
        <div className="grid grid-cols-2 gap-4">
          {/* Bearing Info */}
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center">
                <Wrench size={13} className="text-blue-600" />
              </div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Bearing Info</p>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{tank.bearing_info || <span className="text-slate-400 italic">Not recorded</span>}</p>
          </div>

          {/* Tire Info */}
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center">
                <Wrench size={13} className="text-amber-600" />
              </div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Tire Info</p>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{tank.tire_info || <span className="text-slate-400 italic">Not recorded</span>}</p>
          </div>

          {/* Paint Status */}
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${tank.is_painted ? 'bg-green-100' : 'bg-slate-100'}`}>
                {tank.is_painted
                  ? <CheckCircle size={13} className="text-green-600" />
                  : <XCircle size={13} className="text-slate-400" />
                }
              </div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Paint Status</p>
            </div>
            <p className={`text-sm font-medium ${tank.is_painted ? 'text-green-700' : 'text-slate-500'}`}>
              {tank.is_painted ? 'Painted' : 'Not painted'}
            </p>
            {tank.is_painted && tank.painted_date && (
              <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400">
                <Calendar size={11} />
                Date: {formatDate(tank.painted_date)}
              </div>
            )}
          </div>

          {/* Valve Check */}
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center">
                <ClipboardList size={13} className="text-purple-600" />
              </div>
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Valve Check</p>
            </div>
            {tank.last_valve_check ? (
              <>
                <div className="flex items-center gap-1.5 text-sm text-slate-700">
                  <Calendar size={12} className="text-slate-400" />
                  Last check: {formatDate(tank.last_valve_check)}
                </div>
                {tank.valve_check_notes && (
                  <p className="text-xs text-slate-500 mt-1">{tank.valve_check_notes}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-400 italic">No valve check recorded</p>
            )}
          </div>
        </div>

        {/* Maintenance Logs */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700">Maintenance Log</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowArchived((prev) => !prev)}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition-colors"
              >
                {showArchived ? <ArchiveRestore size={12} /> : <Archive size={12} />}
                {showArchived ? 'Hide archived' : 'Show archived'}
              </button>
              <button
                onClick={() => setShowAddLog(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors"
              >
                <Plus size={12} /> Add Entry
              </button>
            </div>
          </div>

          {showAddLog && (
            <div className="mb-3">
              <LogForm
                tankId={tank.id}
                onSaved={(log) => setLogs((prev) => [log, ...prev])}
                onCancel={() => setShowAddLog(false)}
              />
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-24">
              <div className="w-7 h-7 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-100">
              <ClipboardList size={28} className="text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 font-medium text-sm">No maintenance entries yet</p>
              <p className="text-xs text-slate-400 mt-1">Log inspections, repairs, and service events</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-100 overflow-hidden divide-y divide-slate-50">
              {logs.map((log) => (
                <div key={log.id} className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors ${log.is_archived ? 'opacity-60' : ''}`}>
                  <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Wrench size={14} className="text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-slate-800">{log.maintenance_type}</p>
                      {log.is_archived && (
                        <span className="text-[10px] font-medium bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Archived</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      By {log.performed_by} &middot; {formatDateTime(log.performed_at)}
                    </p>
                    {log.notes && <p className="text-xs text-slate-600 mt-1 italic">{log.notes}</p>}
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => handleArchiveLog(log)}
                      className="p-1.5 text-slate-300 hover:text-slate-500 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0"
                      title={log.is_archived ? 'Restore' : 'Archive'}
                    >
                      {log.is_archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showEditTank && (
        <AddNh3TankModal
          locationId={tank.location_id}
          companyId={tank.company_id}
          tank={tank}
          onClose={() => setShowEditTank(false)}
          onSaved={(updated) => {
            setTank(updated);
            onTankUpdated(updated);
            setShowEditTank(false);
          }}
        />
      )}
    </div>
  );
}
