import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck, Plus, ChevronDown, ChevronUp, CheckSquare, Square, AlertTriangle,
  CheckCircle2, XCircle, User, Calendar, FileText, Loader2, Download, Clock,
  MinusSquare,
} from 'lucide-react';
import { fetchSafetyChecklists, insertSafetyChecklist } from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { Equipment, SafetyChecklist, SafetyChecklistItem } from '../lib/types';

// ── Checklist templates ────────────────────────────────────────────────────

interface TemplateItem {
  id: string;
  category: string;
  label: string;
}

const DAILY_ITEMS: TemplateItem[] = [
  { id: 'd1',  category: 'HAZMON',             label: 'HAZMON unit powered and displaying readings' },
  { id: 'd2',  category: 'HAZMON',             label: 'No alarm conditions present on HAZMON' },
  { id: 'd3',  category: 'Limit Switches',     label: 'Limit switch enclosures sealed and intact — visual check' },
  { id: 'd4',  category: 'Limit Switches',     label: 'No visible damage to limit switch mounting or wiring' },
  { id: 'd5',  category: 'Binful Indicators',  label: 'Binful indicators showing correct status (no false fills)' },
  { id: 'd6',  category: 'Binful Indicators',  label: 'Indicator signal lights / HMI points functioning' },
  { id: 'd7',  category: 'Temp Sensors',       label: 'Temperature monitoring system online and reading' },
  { id: 'd8',  category: 'Temp Sensors',       label: 'No abnormal temperature readings or hotspot alerts' },
  { id: 'd9',  category: 'Rub Blocks',         label: 'Rub blocks in place and not displaced' },
  { id: 'd10', category: 'Rub Blocks',         label: 'Rub block detector / alarm system functional' },
  { id: 'd11', category: 'Whirlygigs',         label: 'Whirlygig rotating freely without obstruction' },
  { id: 'd12', category: 'Whirlygigs',         label: 'No unusual noise or vibration from whirlygig' },
];

const WEEKLY_ITEMS: TemplateItem[] = [
  { id: 'w1',  category: 'HAZMON',             label: 'HAZMON bump test performed and passed' },
  { id: 'w2',  category: 'HAZMON',             label: 'Gas detector response time within spec' },
  { id: 'w3',  category: 'HAZMON',             label: 'HAZMON sensor face clean — no dust buildup' },
  { id: 'w4',  category: 'Limit Switches',     label: 'Upper limit switch physical trigger test — motion stops correctly' },
  { id: 'w5',  category: 'Limit Switches',     label: 'Lower limit switch physical trigger test — motion stops correctly' },
  { id: 'w6',  category: 'Limit Switches',     label: 'Wiring connections tight, terminals free of corrosion' },
  { id: 'w7',  category: 'Binful Indicators',  label: 'Paddle / rotary indicator rotates freely by hand' },
  { id: 'w8',  category: 'Binful Indicators',  label: 'Binful sensor calibration spot check against known reference' },
  { id: 'w9',  category: 'Temp Sensors',       label: 'Temp sensor cable integrity — no kinks, abrasion, or moisture entry' },
  { id: 'w10', category: 'Temp Sensors',       label: 'Sensor readings cross-checked against handheld reference (±2°F tolerance)' },
  { id: 'w11', category: 'Rub Blocks',         label: 'Rub block wear visual measurement — within acceptable range' },
  { id: 'w12', category: 'Rub Blocks',         label: 'Rub block mounting hardware secure — no loose fasteners' },
  { id: 'w13', category: 'Whirlygigs',         label: 'Whirlygig bearing temperature normal (hand-feel check)' },
  { id: 'w14', category: 'Whirlygigs',         label: 'Drive belt / chain tension correct, no fraying' },
];

const QUARTERLY_ITEMS: TemplateItem[] = [
  { id: 'm1',  category: 'HAZMON',             label: 'Full HAZMON calibration with certified reference gas — documented' },
  { id: 'm2',  category: 'HAZMON',             label: 'HAZMON maintenance log updated with calibration data' },
  { id: 'm3',  category: 'HAZMON',             label: 'Backup / redundant sensor tested and verified' },
  { id: 'm4',  category: 'Limit Switches',     label: 'Complete limit switch function test with documented results' },
  { id: 'm5',  category: 'Limit Switches',     label: 'Switch contact resistance measured and recorded' },
  { id: 'm6',  category: 'Limit Switches',     label: 'Limit switch activation setpoints verified against design spec' },
  { id: 'm7',  category: 'Binful Indicators',  label: 'Full calibration with test material — documentation completed' },
  { id: 'm8',  category: 'Binful Indicators',  label: 'Binful alarm setpoint verified and signed off' },
  { id: 'm9',  category: 'Temp Sensors',       label: 'Full cable scan and data download — review for trend anomalies' },
  { id: 'm10', category: 'Temp Sensors',       label: 'Probe condition assessed — no moisture intrusion or probe damage' },
  { id: 'm11', category: 'Rub Blocks',         label: 'Rub block wear measurement recorded and compared to baseline' },
  { id: 'm12', category: 'Rub Blocks',         label: 'Replace rub blocks if wear exceeds 50% — document replacement' },
  { id: 'm13', category: 'Whirlygigs',         label: 'Motor insulation resistance test (Megger) — results recorded' },
  { id: 'm14', category: 'Whirlygigs',         label: 'Bearing lubrication completed per manufacturer spec' },
  { id: 'm15', category: 'Whirlygigs',         label: 'Full operational test at rated speed — vibration within limits' },
];

const TEMPLATES: Record<'daily' | 'weekly' | 'quarterly', TemplateItem[]> = {
  daily: DAILY_ITEMS,
  weekly: WEEKLY_ITEMS,
  quarterly: QUARTERLY_ITEMS,
};

const FREQ_LABELS = { daily: 'Daily', weekly: 'Weekly', quarterly: 'Quarterly' };
const FREQ_OVERDUE_DAYS = { daily: 1, weekly: 7, quarterly: 91 };
const FREQ_COLORS = {
  daily:     { bg: 'bg-blue-600',  light: 'bg-blue-50',  border: 'border-blue-200',  text: 'text-blue-700',  ring: 'focus:ring-blue-500' },
  weekly:    { bg: 'bg-teal-600',  light: 'bg-teal-50',  border: 'border-teal-200',  text: 'text-teal-700',  ring: 'focus:ring-teal-500' },
  quarterly: { bg: 'bg-violet-600', light: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-700', ring: 'focus:ring-violet-500' },
};

const CATEGORY_COLORS: Record<string, string> = {
  'HAZMON':            'bg-red-50 text-red-700 border-red-200',
  'Limit Switches':    'bg-orange-50 text-orange-700 border-orange-200',
  'Binful Indicators': 'bg-amber-50 text-amber-700 border-amber-200',
  'Temp Sensors':      'bg-teal-50 text-teal-700 border-teal-200',
  'Rub Blocks':        'bg-slate-50 text-slate-600 border-slate-200',
  'Whirlygigs':        'bg-blue-50 text-blue-700 border-blue-200',
};

function buildItems(
  frequency: 'daily' | 'weekly' | 'quarterly',
  previousItems?: SafetyChecklistItem[]
): SafetyChecklistItem[] {
  const prevNa = new Set(previousItems?.filter((i) => i.passed === null).map((i) => i.id) ?? []);
  return TEMPLATES[frequency].map((t) => ({
    id: t.id, category: t.category, label: t.label,
    passed: prevNa.has(t.id) ? null : false as boolean | null,
    notes: '',
  }));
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

// ── Frequency status card ──────────────────────────────────────────────────
function FreqStatusCard({
  frequency,
  lastCheck,
  onStart,
}: {
  frequency: 'daily' | 'weekly' | 'quarterly';
  lastCheck: SafetyChecklist | null;
  onStart: () => void;
}) {
  const c = FREQ_COLORS[frequency];
  const overdueDays = FREQ_OVERDUE_DAYS[frequency];
  const label = FREQ_LABELS[frequency];

  let status: 'ok' | 'due-soon' | 'overdue' = 'overdue';
  let daysAgo: number | null = null;
  let nextDue: Date | null = null;

  if (lastCheck) {
    const lastMs = new Date(lastCheck.check_date + 'T12:00:00').getTime();
    const nowMs = Date.now();
    daysAgo = Math.floor((nowMs - lastMs) / 86400000);
    const nextMs = lastMs + overdueDays * 86400000;
    nextDue = new Date(nextMs);
    const daysLeft = Math.floor((nextMs - nowMs) / 86400000);
    if (daysLeft > 2) status = 'ok';
    else if (daysLeft >= 0) status = 'due-soon';
    else status = 'overdue';
  }

  const statusStyles = {
    ok:        'border-green-200 bg-green-50',
    'due-soon': 'border-amber-200 bg-amber-50',
    overdue:   'border-red-200 bg-red-50',
  };

  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className={`rounded-xl border p-4 flex items-center gap-4 ${statusStyles[status]}`}>
      <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0`}>
        <ShieldCheck size={18} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm text-slate-800">{label} Safety Check</p>
        {lastCheck ? (
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <span className="text-xs text-slate-500">
              Last: {fmt(new Date(lastCheck.check_date + 'T12:00:00'))}
              {daysAgo !== null && daysAgo > 0 && <span className="ml-1 text-slate-400">({daysAgo}d ago)</span>}
            </span>
            {status === 'ok' && nextDue && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                <CheckCircle2 size={10} /> Due {fmt(nextDue)}
              </span>
            )}
            {status === 'due-soon' && nextDue && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                <AlertTriangle size={10} /> Due {fmt(nextDue)}
              </span>
            )}
            {status === 'overdue' && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                <AlertTriangle size={10} /> Overdue
              </span>
            )}
            {!lastCheck.all_pass && (
              <span className="text-xs font-medium text-amber-600">Last check had failures</span>
            )}
          </div>
        ) : (
          <p className="text-xs text-red-600 mt-0.5 font-medium">Never completed — required</p>
        )}
      </div>
      <button
        onClick={onStart}
        className={`flex items-center gap-1.5 px-3 py-2 ${c.bg} text-white text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity flex-shrink-0 shadow-sm`}
      >
        <Plus size={13} /> Start
      </button>
    </div>
  );
}

// ── History card ───────────────────────────────────────────────────────────
function CheckHistoryCard({ record }: { record: SafetyChecklist }) {
  const [expanded, setExpanded] = useState(false);
  const c = FREQ_COLORS[record.frequency];
  const passCount = record.items.filter((i) => i.passed === true).length;
  const failItems = record.items.filter((i) => i.passed === false);
  const naCount = record.items.filter((i) => i.passed === null).length;

  const fmt = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });

  // Group items by category for expanded view
  const byCategory: Record<string, SafetyChecklistItem[]> = {};
  for (const item of record.items) {
    if (!byCategory[item.category]) byCategory[item.category] = [];
    byCategory[item.category].push(item);
  }

  return (
    <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-slate-50 transition-colors group"
      >
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
          record.all_pass ? 'bg-green-100' : 'bg-amber-100'
        }`}>
          {record.all_pass
            ? <CheckCircle2 size={15} className="text-green-600" />
            : <AlertTriangle size={15} className="text-amber-500" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm text-slate-800">{fmt(record.check_date)}</p>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c.light} ${c.text}`}>
              {FREQ_LABELS[record.frequency]}
            </span>
            {record.all_pass
              ? <span className="text-xs font-medium bg-green-100 text-green-700 px-2 py-0.5 rounded-full">All Pass</span>
              : <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{failItems.length} Failed</span>
            }
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-xs text-slate-400 flex items-center gap-1"><User size={10} />{record.checked_by}</span>
            <span className="text-xs text-slate-400">{passCount}/{record.items.length - naCount} applicable passed</span>
            {naCount > 0 && <span className="text-xs text-slate-400">{naCount} N/A</span>}
          </div>
        </div>
        {expanded ? <ChevronUp size={14} className="text-slate-400 flex-shrink-0" /> : <ChevronDown size={14} className="text-slate-400 flex-shrink-0" />}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-3">
          {Object.entries(byCategory).map(([category, items]) => {
            const catPass = items.filter((i) => i.passed).length;
            const catColor = CATEGORY_COLORS[category] ?? 'bg-slate-50 text-slate-600 border-slate-200';
            return (
              <div key={category}>
                <div className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border mb-2 ${catColor}`}>
                  {category}
                  <span className="font-normal opacity-70">{catPass}/{items.length}</span>
                </div>
                <div className="space-y-1 ml-1">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-start gap-2">
                      {item.passed === true
                        ? <CheckSquare size={13} className="text-green-500 flex-shrink-0 mt-0.5" />
                        : item.passed === null
                        ? <MinusSquare size={13} className="text-slate-400 flex-shrink-0 mt-0.5" />
                        : <XCircle size={13} className="text-red-400 flex-shrink-0 mt-0.5" />}
                      <div className="flex-1 min-w-0">
                        <span className={`text-xs ${item.passed === true ? 'text-slate-600' : item.passed === null ? 'text-slate-400 italic' : 'text-red-600 font-medium'}`}>
                          {item.label}{item.passed === null && <span className="ml-1 font-medium not-italic text-slate-400">(N/A)</span>}
                        </span>
                        {item.notes && (
                          <p className="text-xs text-slate-400 italic mt-0.5">{item.notes}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {record.notes && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-amber-700 mb-1 flex items-center gap-1">
                <FileText size={11} /> Notes
              </p>
              <p className="text-xs text-amber-800 whitespace-pre-wrap">{record.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Check form ─────────────────────────────────────────────────────────────
function CheckForm({
  equipment,
  frequency,
  previousItems,
  onSubmitted,
  onCancel,
}: {
  equipment: Equipment;
  frequency: 'daily' | 'weekly' | 'quarterly';
  previousItems?: SafetyChecklistItem[];
  onSubmitted: (record: SafetyChecklist) => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const c = FREQ_COLORS[frequency];
  const todayISO = new Date().toISOString().split('T')[0];

  const [checkedBy, setCheckedBy] = useState('');
  const [items, setItems] = useState<SafetyChecklistItem[]>(() => buildItems(frequency, previousItems));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const passCount = items.filter((i) => i.passed === true).length;
  const naCount = items.filter((i) => i.passed === null).length;
  const failItems = items.filter((i) => i.passed === false);
  const applicableCount = items.length - naCount;

  const toggleItem = (id: string) => {
    // Cycle: false → true → null (N/A) → false
    setItems((prev) => prev.map((i) => {
      if (i.id !== id) return i;
      const next = i.passed === false ? true : i.passed === true ? null : false;
      return { ...i, passed: next };
    }));
  };

  const setItemNote = (id: string, note: string) => {
    setItems((prev) => prev.map((i) => i.id === id ? { ...i, notes: note } : i));
  };

  const markAll = () => setItems((prev) => prev.map((i) => ({ ...i, passed: true as boolean | null })));

  // Group by category
  const byCategory: Record<string, SafetyChecklistItem[]> = {};
  for (const item of items) {
    if (!byCategory[item.category]) byCategory[item.category] = [];
    byCategory[item.category].push(item);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkedBy.trim()) { setError('Inspector name is required.'); return; }
    setSubmitting(true);
    setError('');
    try {
      const allPass = items.every((i) => i.passed !== false);
      const record = await insertSafetyChecklist({
        equipment_id: equipment.id,
        frequency,
        checked_by: checkedBy.trim(),
        check_date: todayISO,
        items,
        all_pass: allPass,
        notes: notes.trim(),
      });
      onSubmitted(record);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit checklist');
    } finally {
      setSubmitting(false);
    }
  };

  // suppress unused warning
  void user;

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className={`${c.bg} px-5 py-3 flex items-center justify-between`}>
        <div>
          <p className="font-bold text-white text-sm">
            {FREQ_LABELS[frequency]} Safety Checklist — {equipment.name}
          </p>
          <p className="text-white/70 text-xs mt-0.5 flex items-center gap-1">
            <Calendar size={10} />
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        <span className="text-white/80 text-sm font-medium">{passCount}/{applicableCount} passed{naCount > 0 && ` · ${naCount} N/A`}</span>
      </div>

      <div className="p-5 space-y-5">
        {/* Inspector name */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
            <User size={14} className="text-slate-400" /> Inspector Name *
          </label>
          <input
            autoFocus
            value={checkedBy}
            onChange={(e) => setCheckedBy(e.target.value)}
            placeholder="Full name of person performing check"
            className={`w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${c.ring}`}
          />
        </div>

        {/* Checklist by category */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-700">Checklist Items</p>
            {passCount < applicableCount && (
              <button
                type="button"
                onClick={markAll}
                className="text-xs font-medium text-slate-500 hover:text-green-600 transition-colors border border-dashed border-slate-300 px-3 py-1 rounded-lg hover:border-green-300"
              >
                Mark all Pass
              </button>
            )}
          </div>

          {Object.entries(byCategory).map(([category, catItems]) => {
            const catColor = CATEGORY_COLORS[category] ?? 'bg-slate-50 text-slate-600 border-slate-200';
            const catPass = catItems.filter((i) => i.passed === true).length;
            const catNa = catItems.filter((i) => i.passed === null).length;
            return (
              <div key={category} className="space-y-2">
                <div className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${catColor}`}>
                  {category}
                  <span className="font-normal opacity-70">{catPass}/{catItems.length - catNa}</span>
                  {catNa > 0 && <span className="font-normal opacity-70">· {catNa} N/A</span>}
                </div>
                <div className="space-y-1.5 ml-1">
                  {catItems.map((item) => (
                    <div key={item.id} className={`rounded-lg border p-3 transition-all ${
                      item.passed === true
                        ? 'bg-green-50 border-green-200'
                        : item.passed === null
                        ? 'bg-slate-100 border-slate-300 opacity-70'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}>
                      <label className="flex items-start gap-3 cursor-pointer">
                        <div className="flex-shrink-0 mt-0.5" onClick={() => toggleItem(item.id)}>
                          <input type="checkbox" checked={item.passed === true} onChange={() => toggleItem(item.id)} className="sr-only" />
                          {item.passed === true
                            ? <CheckSquare size={17} className="text-green-500" />
                            : item.passed === null
                            ? <MinusSquare size={17} className="text-slate-400" />
                            : <Square size={17} className="text-slate-300" />}
                        </div>
                        <div className="flex-1 min-w-0" onClick={() => toggleItem(item.id)}>
                          <span className={`text-sm ${item.passed === true ? 'text-green-700' : item.passed === null ? 'text-slate-400 italic' : 'text-slate-700'}`}>
                            {item.label}
                            {item.passed === null && <span className="ml-1.5 text-xs font-semibold not-italic bg-slate-200 text-slate-500 px-1.5 py-0.5 rounded">N/A</span>}
                          </span>
                        </div>
                      </label>
                      {item.passed === false && (
                        <input
                          value={item.notes}
                          onChange={(e) => setItemNote(item.id, e.target.value)}
                          placeholder="Note any issues or observations..."
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* General notes */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
            <FileText size={14} className="text-slate-400" /> General Notes
            <span className="text-xs font-normal text-slate-400 ml-1">(optional)</span>
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional observations, actions taken, or follow-up items..."
            rows={3}
            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 resize-none"
          />
        </div>

        {failItems.length > 0 && !notes.trim() && (
          <p className="text-xs text-amber-600 flex items-center gap-1.5">
            <AlertTriangle size={11} />
            {failItems.length} item{failItems.length > 1 ? 's' : ''} failed — describe corrective action in notes
          </p>
        )}

        {error && <p className="text-sm text-red-500 flex items-center gap-1.5"><AlertTriangle size={13} />{error}</p>}

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onCancel}
            className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !checkedBy.trim()}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 ${c.bg} text-white text-sm font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity`}
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            {submitting ? 'Submitting...' : 'Submit Checklist'}
          </button>
        </div>
      </div>
    </form>
  );
}

// ── Main safety tab ────────────────────────────────────────────────────────
interface Props {
  equipment: Equipment;
}

export default function EquipmentSafetyTab({ equipment }: Props) {
  const [checklists, setChecklists] = useState<SafetyChecklist[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeForm, setActiveForm] = useState<'daily' | 'weekly' | 'quarterly' | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'daily' | 'weekly' | 'quarterly'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try { setChecklists(await fetchSafetyChecklists(equipment.id)); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [equipment.id]);

  useEffect(() => { load(); }, [load]);

  const lastByFreq = (freq: 'daily' | 'weekly' | 'monthly') =>
    checklists.find((c) => c.frequency === freq) ?? null;

  const handleSubmitted = (record: SafetyChecklist) => {
    setChecklists((prev) => [record, ...prev]);
    setActiveForm(null);
  };

  const handleExport = () => {
    const source = historyFilter === 'all' ? checklists : checklists.filter((c) => c.frequency === historyFilter);
    if (!source.length) return;
    const headers = ['Date', 'Frequency', 'Checked By', 'All Pass', 'Pass Count', 'Fail Count', 'Notes', 'Category', 'Item', 'Result', 'Item Notes'];
    const rows: (string | number)[][] = [];
    for (const rec of source) {
      for (const item of rec.items) {
        rows.push([
          rec.check_date, FREQ_LABELS[rec.frequency], rec.checked_by,
          rec.all_pass ? 'Yes' : 'No',
          rec.items.filter((i) => i.passed).length,
          rec.items.filter((i) => !i.passed).length,
          rec.notes ?? '',
          item.category, item.label,
          item.passed === null ? 'N/A' : item.passed ? 'Pass' : 'Fail', item.notes ?? '',
        ]);
      }
    }
    const safeName = equipment.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadXLS(`${safeName}_Safety_Checklists`, headers, rows);
  };

  const displayed = historyFilter === 'all' ? checklists : checklists.filter((c) => c.frequency === historyFilter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 size={24} className="text-slate-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Frequency status overview */}
      {!activeForm && (
        <div className="space-y-3">
          {(['daily', 'weekly', 'quarterly'] as const).map((freq) => (
            <FreqStatusCard
              key={freq}
              frequency={freq}
              lastCheck={lastByFreq(freq)}
              onStart={() => setActiveForm(freq)}
            />
          ))}
        </div>
      )}

      {/* Active form */}
      {activeForm && (
        <CheckForm
          equipment={equipment}
          frequency={activeForm}
          previousItems={lastByFreq(activeForm)?.items}
          onSubmitted={handleSubmitted}
          onCancel={() => setActiveForm(null)}
        />
      )}

      {/* History */}
      {!activeForm && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-1.5">
                <Clock size={13} /> Check History
              </h3>
              <span className="text-xs bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded-full">
                {checklists.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
                {(['all', 'daily', 'weekly', 'quarterly'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setHistoryFilter(f)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      historyFilter === f ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {f === 'all' ? 'All' : FREQ_LABELS[f]}
                  </button>
                ))}
              </div>
              {checklists.length > 0 && (
                <button
                  onClick={handleExport}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors shadow-sm"
                >
                  <Download size={12} /> Export
                </button>
              )}
            </div>
          </div>

          {displayed.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-100">
              <ShieldCheck size={28} className="text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 font-medium text-sm">No safety checks recorded yet</p>
              <p className="text-xs text-slate-400 mt-1">Complete the first check using the status cards above</p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayed.map((rec) => <CheckHistoryCard key={rec.id} record={rec} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
