import { useEffect, useState, useCallback } from 'react';
import { MapPin, Wrench, Plus, ChevronRight, Search, Pencil, Trash2, Boxes, AlertTriangle, Download, ChevronDown, ChevronUp, Building2, X, Check, RefreshCw } from 'lucide-react';
import { fetchLocations, fetchMasterInventory, deleteLocation, fetchCompanies, insertCompany, updateCompany, deleteCompany } from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { Company, Location, MasterInventoryRow } from '../lib/types';
import LocationModal from '../components/modals/LocationModal';
import HardhatIcon from '../components/HardhatIcon';

interface Props {
  onSelectLocation: (location: Location) => void;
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

function CompanyRow({
  company,
  locations,
  isAdmin,
  onSelectLocation,
  onEditLocation,
  onDeleteLocation,
  onEditCompany,
  onDeleteCompany,
}: {
  company: Company;
  locations: Location[];
  isAdmin: boolean;
  onSelectLocation: (loc: Location) => void;
  onEditLocation: (loc: Location, e: React.MouseEvent) => void;
  onDeleteLocation: (loc: Location, e: React.MouseEvent) => void;
  onEditCompany: (company: Company) => void;
  onDeleteCompany: (company: Company) => void;
}) {
  const [open, setOpen] = useState(true);
  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-slate-50 transition-colors text-left group"
      >
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center flex-shrink-0">
          <Building2 size={16} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 text-base leading-tight">{company.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {locations.length} location{locations.length !== 1 ? 's' : ''}
            {company.code && <span className="ml-2 font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-[10px]">Code: {company.code}</span>}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => onEditCompany(company)}
              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Edit company"
            >
              <Pencil size={13} />
            </button>
            <button
              onClick={() => onDeleteCompany(company)}
              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete company"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
        {open
          ? <ChevronUp size={16} className="text-slate-400 flex-shrink-0 ml-1" />
          : <ChevronDown size={16} className="text-slate-400 flex-shrink-0 ml-1" />
        }
      </button>

      {open && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3 bg-slate-50/60">
          {locations.length === 0 ? (
            <p className="text-sm text-slate-400 italic py-2 text-center">No locations assigned to this company yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {locations.map((loc) => (
                <div
                  key={loc.id}
                  onClick={() => onSelectLocation(loc)}
                  className="bg-white rounded-xl border border-slate-100 p-4 hover:border-blue-200 hover:shadow-md transition-all group cursor-pointer"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-sm flex-shrink-0">
                      <Wrench size={18} className="text-white" />
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {isAdmin && (
                        <>
                          <button onClick={(e) => onEditLocation(loc, e)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                            <Pencil size={13} />
                          </button>
                          <button onClick={(e) => onDeleteLocation(loc, e)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                      <ChevronRight size={16} className="text-slate-300 group-hover:text-blue-400 transition-colors" />
                    </div>
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm group-hover:text-blue-700 transition-colors leading-snug">{loc.name}</h3>
                  {loc.subcategory && (
                    <span className="inline-block mt-1 text-[11px] font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">{loc.subcategory}</span>
                  )}
                  {loc.description && (
                    <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{loc.description}</p>
                  )}
                  <p className="text-[11px] text-slate-300 mt-2 flex items-center gap-1">
                    <MapPin size={10} /> Added {formatDate(loc.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CompanyModal({
  company,
  onClose,
  onSaved,
}: {
  company?: Company | null;
  onClose: () => void;
  onSaved: (c: Company) => void;
}) {
  const isEdit = !!company;
  const [name, setName] = useState(company?.name ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const saved = isEdit ? await updateCompany(company.id, name.trim()) : await insertCompany(name.trim());
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save company');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center">
              <Building2 size={16} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-slate-800">{isEdit ? 'Edit Company' : 'Add Company'}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Company Name *</label>
            <input
              autoFocus
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., Acme Grain Co."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading || !name.trim()} className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {loading ? 'Saving...' : <><Check size={14} /> {isEdit ? 'Save Changes' : 'Add Company'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Dashboard({ onSelectLocation }: Props) {
  const { isAdmin, assignedLocations } = useAuth();
  const [tab, setTab] = useState<'locations' | 'inventory'>('locations');
  const [search, setSearch] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [masterInventory, setMasterInventory] = useState<MasterInventoryRow[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [expandedParts, setExpandedParts] = useState<Set<string>>(new Set());
  const [invSearch, setInvSearch] = useState('');
  const [invFilter, setInvFilter] = useState<'all' | 'low'>('all');

  const loadLocationsAndCompanies = useCallback(async () => {
    setLocationsLoading(true);
    setLoadError(false);
    try {
      const [locs, cos] = await Promise.all([fetchLocations(), fetchCompanies()]);
      setLocations(locs);
      setCompanies(cos);
    } catch {
      setLoadError(true);
    } finally {
      setLocationsLoading(false);
    }
  }, []);

  useEffect(() => { loadLocationsAndCompanies(); }, [loadLocationsAndCompanies]);

  const loadMasterInventory = useCallback(async () => {
    const ids = assignedLocations.map((l) => l.id);
    if (ids.length === 0) return;
    setInventoryLoading(true);
    try {
      const rows = await fetchMasterInventory(ids);
      setMasterInventory(rows);
    } finally {
      setInventoryLoading(false);
    }
  }, [assignedLocations]);

  useEffect(() => {
    if (tab === 'inventory') loadMasterInventory();
  }, [tab, loadMasterInventory]);

  const filteredLocations = locations.filter((l) => l.name.toLowerCase().includes(search.toLowerCase()));
  const filteredInventory = masterInventory
    .filter((r) => invFilter === 'all' || r.any_low)
    .filter((r) =>
      invSearch === '' ||
      r.part_name.toLowerCase().includes(invSearch.toLowerCase()) ||
      (r.part_number ?? '').toLowerCase().includes(invSearch.toLowerCase())
    );

  const lowCount = masterInventory.filter((r) => r.any_low).length;

  const handleEditLocation = (loc: Location, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingLocation(loc);
    setShowLocationModal(true);
  };

  const handleDeleteLocation = async (loc: Location, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete "${loc.name}"? This will also delete all equipment and inventory at this location.`)) return;
    try {
      await deleteLocation(loc.id);
      setLocations((prev) => prev.filter((l) => l.id !== loc.id));
    } catch (err) {
      console.error('Failed to delete location:', err);
    }
  };

  const handleLocationSaved = (loc: Location) => {
    if (editingLocation) {
      setLocations((prev) => prev.map((l) => (l.id === loc.id ? loc : l)));
    } else {
      setLocations((prev) => [...prev, loc]);
    }
    setEditingLocation(null);
  };

  const handleCompanySaved = (company: Company) => {
    if (editingCompany) {
      setCompanies((prev) => prev.map((c) => c.id === company.id ? company : c));
    } else {
      setCompanies((prev) => [...prev, company].sort((a, b) => a.name.localeCompare(b.name)));
    }
    setEditingCompany(null);
  };

  const handleDeleteCompany = async (company: Company) => {
    const locs = locations.filter((l) => l.company_id === company.id);
    const msg = locs.length > 0
      ? `Delete "${company.name}"? The ${locs.length} location(s) under it will become unassigned.`
      : `Delete "${company.name}"?`;
    if (!confirm(msg)) return;
    try {
      await deleteCompany(company.id);
      setCompanies((prev) => prev.filter((c) => c.id !== company.id));
      setLocations((prev) => prev.map((l) => l.company_id === company.id ? { ...l, company_id: null } : l));
    } catch (err) {
      console.error('Failed to delete company:', err);
    }
  };

  const toggleExpand = (partId: string) => {
    setExpandedParts((prev) => {
      const next = new Set(prev);
      if (next.has(partId)) next.delete(partId);
      else next.add(partId);
      return next;
    });
  };

  const handleExportInventory = () => {
    const headers = ['Part Name', 'Part #', 'Unit', 'Total Qty', 'Status', 'Location', 'Location Qty', 'Reorder Point', 'Location Status'];
    const rows: (string | number)[][] = [];
    for (const row of filteredInventory) {
      for (const loc of row.locations) {
        const locLow = loc.quantity_available <= loc.reorder_point;
        rows.push([
          row.part_name, row.part_number ?? '', row.unit, row.total_quantity,
          row.any_low ? 'Low Stock' : 'OK', loc.location_name,
          loc.quantity_available, loc.reorder_point, locLow ? 'Low' : 'OK',
        ]);
      }
    }
    downloadXLS('IronTrack_Master_Inventory', headers, rows);
  };

  // Group locations by company
  const companiesWithLocations = companies.map((c) => ({
    company: c,
    locations: filteredLocations.filter((l) => l.company_id === c.id),
  }));
  const unassigned = filteredLocations.filter((l) => !l.company_id);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-6 py-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-sm">
              <HardhatIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800">IronTrack PM</h1>
              <p className="text-sm text-slate-500 mt-0.5">Manage equipment and parts across all locations</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {tab === 'locations' && isAdmin && (
              <>
                <button
                  onClick={() => { setEditingCompany(null); setShowCompanyModal(true); }}
                  className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <Building2 size={15} /> Add Company
                </button>
                <button
                  onClick={() => { setEditingLocation(null); setShowLocationModal(true); }}
                  className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
                >
                  <Plus size={16} /> Add Location
                </button>
              </>
            )}
            {tab === 'inventory' && masterInventory.length > 0 && (
              <button
                onClick={handleExportInventory}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white text-sm font-medium rounded-xl hover:bg-green-700 transition-colors shadow-sm"
              >
                <Download size={16} /> Export to Excel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-6 pt-3 border-b border-slate-100 bg-white">
        <button
          onClick={() => setTab('locations')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            tab === 'locations' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 size={14} />
          Companies
          <span className="ml-1 bg-slate-100 text-slate-500 text-xs px-1.5 py-0.5 rounded-full">{companies.length}</span>
        </button>
        <button
          onClick={() => setTab('inventory')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            tab === 'inventory' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Boxes size={14} />
          Master Inventory
          {lowCount > 0 && tab !== 'inventory' && (
            <span className="ml-1 bg-amber-100 text-amber-700 text-xs px-1.5 py-0.5 rounded-full font-semibold">{lowCount} Low</span>
          )}
        </button>
      </div>

      {tab === 'locations' ? (
        <>
          <div className="px-6 py-3 bg-white border-b border-slate-100">
            <div className="relative max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                placeholder="Search locations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-50 space-y-4">
            {loadError ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle size={28} className="text-red-400" />
                </div>
                <p className="text-slate-700 font-semibold text-lg">Unable to load locations</p>
                <p className="text-slate-400 text-sm mt-1 mb-5">Check your connection and try again.</p>
                <button
                  onClick={loadLocationsAndCompanies}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors mx-auto"
                >
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            ) : locationsLoading ? (
              <div className="flex items-center justify-center h-40">
                <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : companies.length === 0 && locations.length === 0 ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                  <Building2 size={28} className="text-slate-400" />
                </div>
                <p className="text-slate-600 font-semibold text-lg">No companies yet</p>
                <p className="text-slate-400 text-sm mt-1 mb-5">Create a company, then add locations under it</p>
                {isAdmin && (
                  <button
                    onClick={() => { setEditingCompany(null); setShowCompanyModal(true); }}
                    className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors mx-auto"
                  >
                    <Plus size={15} /> Add Company
                  </button>
                )}
              </div>
            ) : (
              <>
                {companiesWithLocations.map(({ company, locations: locs }) => (
                  <CompanyRow
                    key={company.id}
                    company={company}
                    locations={locs}
                    isAdmin={isAdmin}
                    onSelectLocation={onSelectLocation}
                    onEditLocation={handleEditLocation}
                    onDeleteLocation={handleDeleteLocation}
                    onEditCompany={(c) => { setEditingCompany(c); setShowCompanyModal(true); }}
                    onDeleteCompany={handleDeleteCompany}
                  />
                ))}
                {unassigned.length > 0 && (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-200 overflow-hidden">
                    <div className="flex items-center gap-3 px-5 py-4">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
                        <MapPin size={16} className="text-slate-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-600">Unassigned Locations</p>
                        <p className="text-xs text-slate-400">{unassigned.length} location{unassigned.length !== 1 ? 's' : ''} not linked to a company</p>
                      </div>
                    </div>
                    <div className="border-t border-slate-100 px-4 pb-4 pt-3 bg-slate-50/60">
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {unassigned.map((loc) => (
                          <div
                            key={loc.id}
                            onClick={() => onSelectLocation(loc)}
                            className="bg-white rounded-xl border border-slate-100 p-4 hover:border-blue-200 hover:shadow-md transition-all group cursor-pointer"
                          >
                            <div className="flex items-start justify-between mb-3">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-400 to-slate-500 flex items-center justify-center shadow-sm flex-shrink-0">
                                <Wrench size={18} className="text-white" />
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                {isAdmin && (
                                  <>
                                    <button onClick={(e) => handleEditLocation(loc, e)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                      <Pencil size={13} />
                                    </button>
                                    <button onClick={(e) => handleDeleteLocation(loc, e)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                      <Trash2 size={13} />
                                    </button>
                                  </>
                                )}
                                <ChevronRight size={16} className="text-slate-300 group-hover:text-blue-400 transition-colors" />
                              </div>
                            </div>
                            <h3 className="font-bold text-slate-800 text-sm group-hover:text-blue-700 transition-colors">{loc.name}</h3>
                            {loc.subcategory && (
                              <span className="inline-block mt-1 text-[11px] font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">{loc.subcategory}</span>
                            )}
                            {loc.description && (
                              <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{loc.description}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="px-6 py-3 bg-white border-b border-slate-100 flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                placeholder="Search parts..."
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
              <button
                onClick={() => setInvFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  invFilter === 'all' ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                All Parts
              </button>
              <button
                onClick={() => setInvFilter('low')}
                className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  invFilter === 'low' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <AlertTriangle size={11} /> Low Stock {lowCount > 0 && `(${lowCount})`}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
            {inventoryLoading ? (
              <div className="flex items-center justify-center h-40">
                <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredInventory.length === 0 ? (
              <div className="text-center py-20">
                <Boxes size={32} className="text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 font-semibold">
                  {invFilter === 'low' ? 'No low-stock parts' : 'No inventory tracked yet'}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  {invFilter === 'low'
                    ? 'All parts are adequately stocked across your locations'
                    : 'Add inventory to your locations to see it here'}
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="flex items-center gap-6 px-5 py-3 bg-slate-50 border-b border-slate-100">
                  <div className="text-center">
                    <p className="text-lg font-bold text-slate-700">{masterInventory.length}</p>
                    <p className="text-xs text-slate-400">Total Parts</p>
                  </div>
                  <div className="h-8 w-px bg-slate-200" />
                  <div className="text-center">
                    <p className="text-lg font-bold text-slate-700">{assignedLocations.length}</p>
                    <p className="text-xs text-slate-400">Locations</p>
                  </div>
                  <div className="h-8 w-px bg-slate-200" />
                  <div className="text-center">
                    <p className={`text-lg font-bold ${lowCount > 0 ? 'text-amber-600' : 'text-green-600'}`}>{lowCount}</p>
                    <p className="text-xs text-slate-400">Low Stock</p>
                  </div>
                  <div className="h-8 w-px bg-slate-200" />
                  <div className="text-center">
                    <p className="text-lg font-bold text-slate-700">
                      {masterInventory.reduce((s, r) => s + r.total_quantity, 0)}
                    </p>
                    <p className="text-xs text-slate-400">Total Units</p>
                  </div>
                </div>
                <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center px-5 py-2.5 bg-slate-50 border-b border-slate-100">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Part</p>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center w-28">Total On Hand</p>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center w-24">Locations</p>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide text-center w-20">Status</p>
                  <p className="w-8" />
                </div>
                <div className="divide-y divide-slate-50">
                  {filteredInventory.map((row) => {
                    const expanded = expandedParts.has(row.part_id);
                    return (
                      <div key={row.part_id}>
                        <button
                          onClick={() => toggleExpand(row.part_id)}
                          className="w-full grid grid-cols-[1fr_auto_auto_auto_auto] items-center px-5 py-3.5 hover:bg-slate-50 transition-colors text-left"
                        >
                          <div className="min-w-0 pr-4">
                            <p className="font-semibold text-slate-800 text-sm leading-tight">{row.part_name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {row.part_number && <span className="text-xs text-slate-400">#{row.part_number}</span>}
                              {row.description && <span className="text-xs text-slate-400 truncate max-w-xs">{row.description}</span>}
                            </div>
                          </div>
                          <div className="text-center w-28">
                            <span className={`text-base font-bold ${row.any_low ? 'text-amber-600' : 'text-slate-700'}`}>{row.total_quantity}</span>
                            <span className="text-xs text-slate-400 ml-1">{row.unit}</span>
                          </div>
                          <div className="text-center w-24">
                            <span className="inline-block bg-blue-50 text-blue-600 text-xs font-semibold px-2 py-0.5 rounded-full">
                              {row.locations.length} {row.locations.length === 1 ? 'location' : 'locations'}
                            </span>
                          </div>
                          <div className="text-center w-20">
                            {row.any_low ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                                <AlertTriangle size={10} /> Low
                              </span>
                            ) : (
                              <span className="text-xs font-semibold bg-green-100 text-green-700 px-2 py-0.5 rounded-full">OK</span>
                            )}
                          </div>
                          <div className="w-8 flex justify-center">
                            {expanded ? <ChevronUp size={15} className="text-slate-400" /> : <ChevronDown size={15} className="text-slate-400" />}
                          </div>
                        </button>
                        {expanded && (
                          <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-3">
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Location Breakdown</p>
                            <div className="space-y-1.5">
                              {row.locations.map((loc) => {
                                const isLow = loc.quantity_available <= loc.reorder_point;
                                return (
                                  <div key={loc.inventory_id} className="flex items-center gap-4 bg-white rounded-lg px-4 py-2.5 border border-slate-100">
                                    <div className="flex-1">
                                      <p className="text-sm font-medium text-slate-700">{loc.location_name}</p>
                                    </div>
                                    <div className="flex items-center gap-1 text-sm">
                                      <span className={`font-bold ${isLow ? 'text-amber-600' : 'text-slate-700'}`}>{loc.quantity_available}</span>
                                      <span className="text-slate-400 text-xs">{row.unit}</span>
                                    </div>
                                    <div className="text-xs text-slate-400 w-28 text-right">Reorder at {loc.reorder_point}</div>
                                    <div className="w-16 text-right">
                                      {isLow ? (
                                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600"><AlertTriangle size={10} /> Low</span>
                                      ) : (
                                        <span className="text-xs font-semibold text-green-600">OK</span>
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
            )}
          </div>
        </>
      )}

      {showLocationModal && (
        <LocationModal
          location={editingLocation}
          companies={companies}
          onClose={() => { setShowLocationModal(false); setEditingLocation(null); }}
          onSaved={handleLocationSaved}
        />
      )}
      {showCompanyModal && (
        <CompanyModal
          company={editingCompany}
          onClose={() => { setShowCompanyModal(false); setEditingCompany(null); }}
          onSaved={handleCompanySaved}
        />
      )}
    </div>
  );
}
