import { useState, useEffect, useCallback } from 'react';
import {
  Boxes, Search, AlertTriangle, Download, ChevronDown, ChevronUp,
  Building2, MapPin, Package, TrendingDown, CheckCircle2, Loader2,
} from 'lucide-react';
import { fetchMasterInventory } from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { MasterInventoryRow } from '../lib/types';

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

export default function MasterInventoryPage() {
  const { company, assignedLocations } = useAuth();

  const [inventory, setInventory] = useState<MasterInventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedParts, setExpandedParts] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'low'>('all');

  const loadInventory = useCallback(async () => {
    const ids = assignedLocations.map((l) => l.id);
    if (ids.length === 0) { setLoading(false); return; }
    setLoading(true);
    try {
      setInventory(await fetchMasterInventory(ids));
    } finally {
      setLoading(false);
    }
  }, [assignedLocations]);

  useEffect(() => { loadInventory(); }, [loadInventory]);

  const toggleExpand = (partId: string) =>
    setExpandedParts((prev) => {
      const next = new Set(prev);
      next.has(partId) ? next.delete(partId) : next.add(partId);
      return next;
    });

  const expandAll = () => setExpandedParts(new Set(filtered.map((r) => r.part_id)));
  const collapseAll = () => setExpandedParts(new Set());

  const filtered = inventory
    .filter((r) => filter === 'all' || r.any_low)
    .filter((r) =>
      search === '' ||
      r.part_name.toLowerCase().includes(search.toLowerCase()) ||
      (r.part_number ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (r.description ?? '').toLowerCase().includes(search.toLowerCase())
    );

  const lowCount = inventory.filter((r) => r.any_low).length;
  const totalUnits = inventory.reduce((s, r) => s + r.total_quantity, 0);

  const handleExport = () => {
    const headers = ['Part Name', 'Part #', 'Unit', 'Total Qty', 'Status', 'Location', 'Location Qty', 'Reorder Point', 'Location Status'];
    const rows: (string | number)[][] = [];
    for (const row of filtered) {
      for (const loc of row.locations) {
        const locLow = loc.quantity_available <= loc.reorder_point;
        rows.push([
          row.part_name, row.part_number ?? '', row.unit, row.total_quantity,
          row.any_low ? 'Low Stock' : 'OK', loc.location_name,
          loc.quantity_available, loc.reorder_point, locLow ? 'Low' : 'OK',
        ]);
      }
    }
    downloadXLS(`${company?.name ?? 'Company'}_Master_Inventory`, headers, rows);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-6 py-5 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-sm">
              <Boxes size={20} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-800">Master Inventory</h1>
                {company && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">
                    <Building2 size={11} /> {company.name}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-400 mt-0.5">
                All parts tracked across {assignedLocations.length} location{assignedLocations.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          {inventory.length > 0 && (
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white text-sm font-medium rounded-xl hover:bg-teal-700 transition-colors shadow-sm"
            >
              <Download size={15} /> Export to Excel
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white border-b border-slate-100 px-6 py-3 flex items-center gap-3 flex-shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-slate-50"
            placeholder="Search parts by name, number, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
          <button
            onClick={() => setFilter('all')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              filter === 'all' ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Package size={12} /> All Parts
          </button>
          <button
            onClick={() => setFilter('low')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              filter === 'low' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <TrendingDown size={12} /> Low Stock
            {lowCount > 0 && (
              <span className={`ml-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                filter === 'low' ? 'bg-amber-100 text-amber-700' : 'bg-amber-100 text-amber-600'
              }`}>{lowCount}</span>
            )}
          </button>
        </div>
        {filtered.length > 0 && (
          <div className="flex gap-2 ml-auto">
            <button onClick={expandAll} className="text-xs text-slate-500 hover:text-teal-600 transition-colors font-medium">
              Expand all
            </button>
            <span className="text-slate-300">|</span>
            <button onClick={collapseAll} className="text-xs text-slate-500 hover:text-teal-600 transition-colors font-medium">
              Collapse all
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 size={28} className="text-teal-600 animate-spin" />
          </div>
        ) : assignedLocations.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
              <MapPin size={26} className="text-slate-300" />
            </div>
            <p className="text-slate-600 font-semibold">No locations assigned</p>
            <p className="text-sm text-slate-400 mt-1">You must be assigned to at least one location to view inventory.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
              <Boxes size={26} className="text-slate-300" />
            </div>
            <p className="text-slate-600 font-semibold">
              {filter === 'low' ? 'No low-stock parts' : search ? 'No parts match your search' : 'No inventory tracked yet'}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {filter === 'low'
                ? 'All parts are adequately stocked across your locations.'
                : search
                ? 'Try a different search term.'
                : 'Add inventory items to your locations to see them here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Stats */}
            <div className="grid grid-cols-4 gap-4">
              {[
                { icon: <Package size={18} />, value: inventory.length, label: 'Unique Parts', color: 'text-slate-700', bg: 'bg-slate-100' },
                { icon: <MapPin size={18} />, value: assignedLocations.length, label: 'Locations', color: 'text-blue-600', bg: 'bg-blue-100' },
                { icon: <TrendingDown size={18} />, value: lowCount, label: 'Low Stock', color: lowCount > 0 ? 'text-amber-600' : 'text-green-600', bg: lowCount > 0 ? 'bg-amber-100' : 'bg-green-100' },
                { icon: <Boxes size={18} />, value: totalUnits.toLocaleString(), label: 'Total Units', color: 'text-teal-600', bg: 'bg-teal-100' },
              ].map(({ icon, value, label, color, bg }) => (
                <div key={label} className="bg-white rounded-xl border border-slate-100 px-5 py-4 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${bg} ${color} flex items-center justify-center flex-shrink-0`}>
                    {icon}
                  </div>
                  <div>
                    <p className={`text-xl font-bold ${color} leading-tight`}>{value}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{label}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
              {/* Column headers */}
              <div className="grid grid-cols-[1fr_120px_110px_90px_36px] items-center px-5 py-3 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Part</p>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center">Total On Hand</p>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center">Locations</p>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center">Status</p>
                <p />
              </div>

              <div className="divide-y divide-slate-50">
                {filtered.map((row) => {
                  const expanded = expandedParts.has(row.part_id);
                  return (
                    <div key={row.part_id}>
                      <button
                        onClick={() => toggleExpand(row.part_id)}
                        className="w-full grid grid-cols-[1fr_120px_110px_90px_36px] items-center px-5 py-4 hover:bg-slate-50 transition-colors text-left group"
                      >
                        <div className="min-w-0 pr-4">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-800 text-sm leading-tight">{row.part_name}</p>
                            {row.any_low && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full flex-shrink-0">
                                <AlertTriangle size={8} /> Low
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {row.part_number && (
                              <span className="text-xs font-mono text-slate-400">#{row.part_number}</span>
                            )}
                            {row.description && (
                              <span className="text-xs text-slate-400 truncate max-w-xs">{row.description}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-center">
                          <span className={`text-lg font-bold ${row.any_low ? 'text-amber-600' : 'text-slate-700'}`}>
                            {row.total_quantity}
                          </span>
                          <span className="text-xs text-slate-400 ml-1">{row.unit}</span>
                        </div>
                        <div className="text-center">
                          <span className="inline-block bg-blue-50 text-blue-600 text-xs font-semibold px-2 py-0.5 rounded-full">
                            {row.locations.length} {row.locations.length === 1 ? 'loc' : 'locs'}
                          </span>
                        </div>
                        <div className="text-center">
                          {row.any_low ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                              <AlertTriangle size={10} /> Low
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                              <CheckCircle2 size={10} /> OK
                            </span>
                          )}
                        </div>
                        <div className="flex justify-center">
                          {expanded
                            ? <ChevronUp size={15} className="text-slate-400" />
                            : <ChevronDown size={15} className="text-slate-400 group-hover:text-slate-600 transition-colors" />
                          }
                        </div>
                      </button>

                      {expanded && (
                        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-2.5 flex items-center gap-1.5">
                            <MapPin size={11} /> Location Breakdown
                          </p>
                          <div className="space-y-1.5">
                            {row.locations.map((loc) => {
                              const isLow = loc.quantity_available <= loc.reorder_point;
                              const pct = loc.reorder_point > 0
                                ? Math.min(100, (loc.quantity_available / (loc.reorder_point * 2)) * 100)
                                : 100;
                              return (
                                <div key={loc.inventory_id} className="flex items-center gap-4 bg-white rounded-lg px-4 py-3 border border-slate-100 hover:border-slate-200 transition-colors">
                                  <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center flex-shrink-0">
                                    <MapPin size={13} className="text-slate-400" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-700 truncate">{loc.location_name}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                      <div className="flex-1 max-w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-all ${isLow ? 'bg-amber-400' : 'bg-teal-500'}`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <span className="text-[11px] text-slate-400">Reorder at {loc.reorder_point}</span>
                                    </div>
                                  </div>
                                  <div className="text-right flex-shrink-0">
                                    <div className="flex items-baseline gap-1">
                                      <span className={`text-lg font-bold ${isLow ? 'text-amber-600' : 'text-slate-700'}`}>
                                        {loc.quantity_available}
                                      </span>
                                      <span className="text-xs text-slate-400">{row.unit}</span>
                                    </div>
                                    {isLow ? (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600">
                                        <AlertTriangle size={9} /> Low Stock
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-green-600">
                                        <CheckCircle2 size={9} /> In Stock
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
