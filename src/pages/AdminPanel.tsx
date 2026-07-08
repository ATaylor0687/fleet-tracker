import { useState, useEffect, useRef } from 'react';
import {
  Building2, MapPin, Plus, Pencil, Trash2, Check, X, ChevronRight,
  Loader2, Search, AlertCircle, Wrench, Mail, Tag, Users, Shield,
  Truck, Boxes, QrCode, ShieldCheck, Zap, FlaskConical,
} from 'lucide-react';
import {
  fetchCompanies, insertCompany, updateCompany, updateCompanyFeatures, deleteCompany,
  fetchLocations, insertLocation, updateLocation, deleteLocation,
  fetchAllUsers, fetchAllLocationAssignments,
} from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { Company, Location, UserProfile } from '../lib/types';

const SUBCATEGORIES = [
  'Grain Elevator', 'Pump Station', 'Processing Plant', 'Storage Facility',
  'Maintenance Shop', 'Office', 'Warehouse', 'Field Site', 'Terminal', 'Other',
];

// ── Inline company name editor ─────────────────────────────────────────────
function InlineEdit({
  value,
  onSave,
  onCancel,
}: { value: string; onSave: (v: string) => void; onCancel: () => void }) {
  const [val, setVal] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (val.trim()) onSave(val.trim()); }}
      className="flex items-center gap-1.5 flex-1">
      <input
        ref={ref}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="flex-1 min-w-0 border border-blue-400 rounded-lg px-2.5 py-1 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      />
      <button type="submit" disabled={!val.trim()}
        className="p-1 text-green-600 hover:bg-green-50 rounded-md transition-colors disabled:opacity-40">
        <Check size={14} />
      </button>
      <button type="button" onClick={onCancel}
        className="p-1 text-slate-400 hover:bg-slate-100 rounded-md transition-colors">
        <X size={14} />
      </button>
    </form>
  );
}

// ── Add-location inline form ───────────────────────────────────────────────
function AddLocationRow({
  companyId,
  onAdded,
  onCancel,
}: { companyId: string; onAdded: (loc: Location) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const loc = await insertLocation(name.trim(), description.trim(), email.trim(), subcategory || undefined, companyId);
      onAdded(loc);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add location');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit}
      className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">New Location</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Name *</label>
          <input ref={ref} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Pump Station 1"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
          <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">-- None --</option>
            {SUBCATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Alert Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="alerts@co.com"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={loading || !name.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
          {loading ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          Add Location
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Edit-location drawer form ──────────────────────────────────────────────
function EditLocationForm({
  location,
  onSaved,
  onCancel,
}: { location: Location; onSaved: (loc: Location) => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    name: location.name,
    subcategory: location.subcategory || '',
    description: location.description || '',
    notification_email: location.notification_email || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const updated = await updateLocation(location.id, {
        name: form.name.trim(),
        description: form.description.trim(),
        notification_email: form.notification_email.trim(),
        subcategory: form.subcategory,
        company_id: location.company_id,
      });
      onSaved(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
      <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Edit Location</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Name *</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
          <select value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">-- None --</option>
            {SUBCATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Alert Email</label>
          <input type="email" value={form.notification_email}
            onChange={(e) => setForm({ ...form, notification_email: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      {error && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={loading || !form.name.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors">
          {loading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
          Save
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── User avatar chip ───────────────────────────────────────────────────────
function UserChip({ user }: { user: UserProfile }) {
  const initials = (user.display_name || user.email).slice(0, 2).toUpperCase();
  const isAdmin = user.role === 'admin';
  return (
    <div className="flex items-center gap-1.5 bg-slate-100 rounded-full pl-1 pr-2.5 py-1 shrink-0" title={user.display_name || user.email}>
      <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
        isAdmin ? 'bg-blue-600 text-white' : 'bg-slate-400 text-white'
      }`}>
        {initials}
      </div>
      <span className="text-xs font-medium text-slate-600 max-w-[80px] truncate">
        {user.display_name || user.email.split('@')[0]}
      </span>
    </div>
  );
}

// ── Main panel ─────────────────────────────────────────────────────────────
export default function AdminPanel() {
  const { isAdmin, company: authCompany, profile, refreshProfile, refreshCompany } = useAuth();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  // map: location_id → user_id[]
  const [locationUserIds, setLocationUserIds] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [companySearch, setCompanySearch] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  // Feature flag draft state (unsaved changes per selected company)
  type FeatureDraft = {
    feature_powered_trucks: boolean;
    feature_inventory: boolean;
    feature_qr_codes: boolean;
    feature_safety_checks: boolean;
    feature_nh3: boolean;
  };
  const [featureDraft, setFeatureDraft] = useState<FeatureDraft | null>(null);
  const [featureSaving, setFeatureSaving] = useState(false);
  const [featureError, setFeatureError] = useState('');

  // Company editing state
  const [addingCompany, setAddingCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState('');
  const [addingCompanyLoading, setAddingCompanyLoading] = useState(false);
  const [addingCompanyError, setAddingCompanyError] = useState('');
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const newCompanyRef = useRef<HTMLInputElement>(null);

  // Location editing state
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchCompanies(), fetchLocations(), fetchAllUsers(), fetchAllLocationAssignments()])
      .then(([c, l, u, assignments]) => {
        setCompanies(c);
        setLocations(l);
        setUsers(u);
        const map: Record<string, string[]> = {};
        for (const a of assignments) {
          if (!map[a.location_id]) map[a.location_id] = [];
          map[a.location_id].push(a.user_id);
        }
        setLocationUserIds(map);
        if (c.length > 0) setSelectedCompanyId(c[0].id);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (addingCompany) setTimeout(() => newCompanyRef.current?.focus(), 50);
  }, [addingCompany]);

  // Reset draft when selected company changes
  useEffect(() => {
    const co = companies.find((c) => c.id === selectedCompanyId);
    if (co) {
      setFeatureDraft({
        feature_powered_trucks: Boolean(co.feature_powered_trucks),
        feature_inventory: Boolean(co.feature_inventory),
        feature_qr_codes: Boolean(co.feature_qr_codes),
        feature_safety_checks: Boolean(co.feature_safety_checks),
        feature_nh3: Boolean(co.feature_nh3),
      });
    } else {
      setFeatureDraft(null);
    }
    setFeatureError('');
  }, [selectedCompanyId, companies]);

  // ── Company actions ──────────────────────────────────────────────────────
  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    setAddingCompanyLoading(true);
    setAddingCompanyError('');
    try {
      const co = await insertCompany(newCompanyName.trim());
      setCompanies((prev) => [...prev, co].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedCompanyId(co.id);
      setNewCompanyName('');
      setAddingCompany(false);
    } catch (err: unknown) {
      setAddingCompanyError(err instanceof Error ? err.message : 'Failed to add company');
    } finally {
      setAddingCompanyLoading(false);
    }
  };

  const handleRenameCompany = async (id: string, name: string) => {
    try {
      const co = await updateCompany(id, name);
      setCompanies((prev) => prev.map((c) => c.id === id ? co : c));
    } catch (err) {
      console.error(err);
    } finally {
      setEditingCompanyId(null);
    }
  };

  const handleToggleFeatureDraft = (
    field: 'feature_powered_trucks' | 'feature_inventory' | 'feature_qr_codes' | 'feature_safety_checks' | 'feature_nh3',
    value: boolean
  ) => {
    setFeatureDraft((prev) => prev ? { ...prev, [field]: value } : prev);
    setFeatureError('');
  };

  const handleEnableAllDraft = () => {
    setFeatureDraft({
      feature_powered_trucks: true,
      feature_inventory: true,
      feature_qr_codes: true,
      feature_safety_checks: true,
      feature_nh3: true,
    });
    setFeatureError('');
  };

  const handleSaveFeatures = async () => {
    if (!selectedCompanyId || !featureDraft) return;
    setFeatureSaving(true);
    setFeatureError('');
    try {
      const saved = await updateCompanyFeatures(selectedCompanyId, featureDraft);
      setCompanies((prev) => prev.map((c) => c.id === selectedCompanyId ? saved : c));
      // Update the auth context so feature flags reflect immediately in the UI.
      // Use refreshCompany (direct company update) when the admin belongs to this company;
      // fall back to refreshProfile for any other case.
      if (profile?.company_id === selectedCompanyId) {
        await refreshCompany(selectedCompanyId);
      } else {
        await refreshProfile();
      }
    } catch (err) {
      console.error(err);
      setFeatureError(err instanceof Error ? err.message : 'Failed to save features');
    } finally {
      setFeatureSaving(false);
    }
  };

  const handleResetFeatures = () => {
    const co = companies.find((c) => c.id === selectedCompanyId);
    if (!co) return;
    setFeatureDraft({
      feature_powered_trucks: Boolean(co.feature_powered_trucks),
      feature_inventory: Boolean(co.feature_inventory),
      feature_qr_codes: Boolean(co.feature_qr_codes),
      feature_safety_checks: Boolean(co.feature_safety_checks),
      feature_nh3: Boolean(co.feature_nh3),
    });
    setFeatureError('');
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
      if (selectedCompanyId === company.id) {
        const remaining = companies.filter((c) => c.id !== company.id);
        setSelectedCompanyId(remaining.length > 0 ? remaining[0].id : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Location actions ─────────────────────────────────────────────────────
  const handleLocationAdded = (loc: Location) => {
    setLocations((prev) => [...prev, loc]);
    setShowAddLocation(false);
  };

  const handleLocationSaved = (loc: Location) => {
    setLocations((prev) => prev.map((l) => l.id === loc.id ? loc : l));
    setEditingLocationId(null);
  };

  const handleDeleteLocation = async (loc: Location) => {
    if (!confirm(`Delete "${loc.name}"? All equipment and inventory at this location will also be deleted.`)) return;
    try {
      await deleteLocation(loc.id);
      setLocations((prev) => prev.filter((l) => l.id !== loc.id));
    } catch (err) {
      console.error(err);
    }
  };

  // ── Derived data ─────────────────────────────────────────────────────────
  const usersById = Object.fromEntries(users.map((u) => [u.id, u]));
  const selectedCompany = companies.find((c) => c.id === selectedCompanyId) ?? null;
  const filteredCompanies = companies.filter((c) =>
    c.name.toLowerCase().includes(companySearch.toLowerCase())
  );
  const companyLocations = locations.filter((l) => l.company_id === selectedCompanyId);
  const filteredLocations = companyLocations.filter((l) =>
    l.name.toLowerCase().includes(locationSearch.toLowerCase()) ||
    (l.subcategory ?? '').toLowerCase().includes(locationSearch.toLowerCase())
  );
  const filteredUsers = users.filter((u) =>
    (u.display_name || u.email).toLowerCase().includes(userSearch.toLowerCase())
  );

  const getLocationUsers = (locId: string): UserProfile[] =>
    (locationUserIds[locId] ?? []).flatMap((uid) => usersById[uid] ? [usersById[uid]] : []);

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={28} className="text-red-500" />
          </div>
          <p className="text-slate-800 font-semibold text-lg">Admin Access Required</p>
          <p className="text-slate-400 text-sm mt-1">You don't have permission to view this page.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-50">
        <Loader2 size={28} className="text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-sm">
            <Building2 size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Company &amp; Location Setup</h1>
            <p className="text-sm text-slate-500">Manage companies, locations, and users</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="bg-slate-100 text-slate-600 font-semibold px-2.5 py-1 rounded-full">
            {companies.length} {companies.length === 1 ? 'company' : 'companies'}
          </span>
          <span className="bg-blue-50 text-blue-600 font-semibold px-2.5 py-1 rounded-full">
            {locations.filter((l) => l.company_id).length} locations
          </span>
          <span className="bg-slate-100 text-slate-600 font-semibold px-2.5 py-1 rounded-full">
            {users.length} {users.length === 1 ? 'user' : 'users'}
          </span>
        </div>
      </div>

      {/* ── Users section ──────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-100 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center">
              <Users size={14} className="text-slate-500" />
            </div>
            <h2 className="text-sm font-bold text-slate-700">Users</h2>
            <span className="text-xs bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded-full">
              {users.length}
            </span>
          </div>
          {users.length > 4 && (
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter users..."
                className="pl-7 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50 w-44"
              />
            </div>
          )}
        </div>

        {users.length === 0 ? (
          <p className="text-sm text-slate-400 italic">No users yet. Create users via User Management in Settings.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {filteredUsers.map((user) => {
              const initials = (user.display_name || user.email).slice(0, 2).toUpperCase();
              const isAdmin = user.role === 'admin';
              const assignedCount = Object.values(locationUserIds).filter((uids) => uids.includes(user.id)).length;
              return (
                <div
                  key={user.id}
                  className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 hover:border-slate-300 transition-colors"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isAdmin ? 'bg-blue-600 text-white' : 'bg-slate-300 text-slate-700'
                  }`}>
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 leading-tight truncate max-w-[120px]">
                      {user.display_name || user.email.split('@')[0]}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {isAdmin ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                          <Shield size={9} /> Admin
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full">
                          User
                        </span>
                      )}
                      {!isAdmin && (
                        <span className="text-[10px] text-slate-400">
                          {assignedCount} loc{assignedCount !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Company / Location split panel ─────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Left — Company list */}
        <div className="w-80 flex-shrink-0 bg-white border-r border-slate-100 flex flex-col">
          <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={companySearch}
                onChange={(e) => setCompanySearch(e.target.value)}
                placeholder="Search companies..."
                className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
              />
            </div>
            {!addingCompany ? (
              <button
                onClick={() => { setAddingCompany(true); setAddingCompanyError(''); }}
                className="w-full flex items-center justify-center gap-2 py-2 bg-slate-800 text-white text-sm font-medium rounded-lg hover:bg-slate-700 transition-colors"
              >
                <Plus size={14} /> Add Company
              </button>
            ) : (
              <form onSubmit={handleAddCompany} className="space-y-2">
                <input
                  ref={newCompanyRef}
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Company name..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyDown={(e) => e.key === 'Escape' && setAddingCompany(false)}
                />
                {addingCompanyError && (
                  <p className="text-xs text-red-500">{addingCompanyError}</p>
                )}
                <div className="flex gap-1.5">
                  <button type="submit" disabled={addingCompanyLoading || !newCompanyName.trim()}
                    className="flex-1 flex items-center justify-center gap-1 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                    {addingCompanyLoading ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    Save
                  </button>
                  <button type="button" onClick={() => { setAddingCompany(false); setNewCompanyName(''); setAddingCompanyError(''); }}
                    className="px-3 py-2 border border-slate-200 text-slate-600 text-sm rounded-lg hover:bg-slate-50 transition-colors">
                    <X size={13} />
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            {filteredCompanies.length === 0 ? (
              <div className="text-center py-10 px-4">
                <Building2 size={24} className="text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-400">
                  {companySearch ? 'No companies match your search.' : 'No companies yet. Add one above.'}
                </p>
              </div>
            ) : (
              filteredCompanies.map((company) => {
                const locCount = locations.filter((l) => l.company_id === company.id).length;
                const isSelected = company.id === selectedCompanyId;
                return (
                  <div key={company.id}>
                    <button
                      onClick={() => {
                        setSelectedCompanyId(company.id);
                        setEditingCompanyId(null);
                        setShowAddLocation(false);
                        setFeatureError('');
                        setEditingLocationId(null);
                        setLocationSearch('');
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors group ${
                        isSelected
                          ? 'bg-blue-50 border-r-2 border-blue-600'
                          : 'hover:bg-slate-50 border-r-2 border-transparent'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
                        isSelected ? 'bg-blue-600' : 'bg-slate-100 group-hover:bg-slate-200'
                      }`}>
                        <Building2 size={15} className={isSelected ? 'text-white' : 'text-slate-500'} />
                      </div>
                      <div className="flex-1 min-w-0">
                        {editingCompanyId === company.id ? (
                          <div onClick={(e) => e.stopPropagation()}>
                            <InlineEdit
                              value={company.name}
                              onSave={(v) => handleRenameCompany(company.id, v)}
                              onCancel={() => setEditingCompanyId(null)}
                            />
                          </div>
                        ) : (
                          <>
                            <p className={`font-semibold text-sm truncate ${isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                              {company.name}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {locCount} location{locCount !== 1 ? 's' : ''}
                              {company.code && (
                                <span className="ml-1.5 font-mono bg-slate-100 text-slate-500 px-1 rounded text-[10px]">
                                  {company.code}
                                </span>
                              )}
                            </p>
                          </>
                        )}
                      </div>
                      {editingCompanyId !== company.id && (
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                          onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setEditingCompanyId(company.id)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title="Rename"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={() => handleDeleteCompany(company)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                      {!editingCompanyId && isSelected && (
                        <ChevronRight size={14} className="text-blue-400 flex-shrink-0 ml-1" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right — Locations for selected company */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!selectedCompany ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                  <Building2 size={24} className="text-slate-300" />
                </div>
                <p className="text-slate-500 font-medium">Select a company to manage its locations</p>
              </div>
            </div>
          ) : (
            <>
              {/* Location panel header */}
              <div className="bg-white border-b border-slate-100 px-6 py-4 flex items-center gap-4 flex-shrink-0">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-800 truncate">{selectedCompany.name}</h2>
                    {selectedCompany.code && (
                      <span className="font-mono text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full flex-shrink-0">
                        Code: {selectedCompany.code}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {companyLocations.length} location{companyLocations.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="relative w-52">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    placeholder="Filter locations..."
                    className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  />
                </div>
                <button
                  onClick={() => { setShowAddLocation(true); setEditingLocationId(null); }}
                  disabled={showAddLocation}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex-shrink-0 shadow-sm"
                >
                  <Plus size={14} /> Add Location
                </button>
              </div>

              {/* Location list */}
              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {/* ── Feature Package ───────────────────────── */}
                {selectedCompany && featureDraft && (() => {
                  const co = companies.find((c) => c.id === selectedCompany.id)!;
                  const enabledCount = [
                    featureDraft.feature_powered_trucks,
                    featureDraft.feature_inventory,
                    featureDraft.feature_qr_codes,
                    featureDraft.feature_safety_checks,
                    featureDraft.feature_nh3,
                  ].filter(Boolean).length;
                  const tier = enabledCount >= 3 ? 'IronTrack 360' : 'IronTrack PRO';
                  const isAll = enabledCount === 5;
                  const isDirty =
                    featureDraft.feature_powered_trucks !== Boolean(co.feature_powered_trucks) ||
                    featureDraft.feature_inventory !== Boolean(co.feature_inventory) ||
                    featureDraft.feature_qr_codes !== Boolean(co.feature_qr_codes) ||
                    featureDraft.feature_safety_checks !== Boolean(co.feature_safety_checks) ||
                    featureDraft.feature_nh3 !== Boolean(co.feature_nh3);
                  const FEATURES = [
                    { field: 'feature_powered_trucks' as const, label: 'Powered Trucks', sublabel: 'Vehicle inspection logs', icon: <Truck size={14} /> },
                    { field: 'feature_inventory' as const, label: 'Inventory', sublabel: 'Parts & stock management', icon: <Boxes size={14} /> },
                    { field: 'feature_qr_codes' as const, label: 'QR Codes', sublabel: 'QR generation & lookup', icon: <QrCode size={14} /> },
                    { field: 'feature_safety_checks' as const, label: 'Safety Checks', sublabel: 'Equipment safety checklists', icon: <ShieldCheck size={14} /> },
                    { field: 'feature_nh3' as const, label: 'NH3 / Anhydrous', sublabel: 'Tank tracking & maintenance', icon: <FlaskConical size={14} /> },
                  ] as const;
                  return (
                    <div className={`bg-white rounded-xl border overflow-hidden mb-1 transition-colors ${isDirty ? 'border-blue-300' : 'border-slate-200'}`}>
                      {/* Card header */}
                      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                        <div className="flex items-center gap-2">
                          <Zap size={14} className="text-slate-500" />
                          <span className="text-sm font-bold text-slate-700">Feature Package</span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                            tier === 'IronTrack 360'
                              ? 'text-amber-600 bg-amber-50 border-amber-200'
                              : 'text-blue-600 bg-blue-50 border-blue-200'
                          }`}>
                            {tier}
                          </span>
                          {isDirty && (
                            <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                              Unsaved
                            </span>
                          )}
                        </div>
                        {!isAll && (
                          <button
                            onClick={handleEnableAllDraft}
                            className="text-xs font-semibold text-amber-600 hover:text-amber-700 hover:bg-amber-50 px-2.5 py-1 rounded-lg transition-colors border border-amber-200"
                          >
                            Enable All
                          </button>
                        )}
                      </div>

                      {/* Feature toggles */}
                      <div className="grid grid-cols-2 gap-0 divide-x divide-y divide-slate-100">
                        {FEATURES.map(({ field, label, sublabel, icon }) => {
                          const enabled = featureDraft[field];
                          return (
                            <button
                              key={field}
                              onClick={() => handleToggleFeatureDraft(field, !enabled)}
                              className={`flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                                enabled ? 'bg-white hover:bg-slate-50' : 'bg-slate-50 hover:bg-slate-100'
                              }`}
                            >
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors ${
                                enabled ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-400'
                              }`}>
                                {icon}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm font-semibold leading-tight ${enabled ? 'text-slate-800' : 'text-slate-400'}`}>
                                  {label}
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{sublabel}</p>
                              </div>
                              <div className={`w-9 h-5 rounded-full flex-shrink-0 relative transition-colors ${
                                enabled ? 'bg-blue-600' : 'bg-slate-300'
                              }`}>
                                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                                  enabled ? 'left-4' : 'left-0.5'
                                }`} />
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Footer: save / cancel / error */}
                      <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
                        <p className="text-[11px] text-slate-400 flex-1">
                          Equipment is always included. {enabledCount}/5 modules enabled.
                        </p>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {featureError && (
                            <p className="text-[11px] text-red-600 flex items-center gap-1">
                              <AlertCircle size={11} />{featureError}
                            </p>
                          )}
                          <button
                            onClick={handleResetFeatures}
                            disabled={!isDirty || featureSaving}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            Reset
                          </button>
                          <button
                            onClick={handleSaveFeatures}
                            disabled={!isDirty || featureSaving}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            {featureSaving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                            Save Package
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {showAddLocation && (
                  <AddLocationRow
                    companyId={selectedCompany.id}
                    onAdded={handleLocationAdded}
                    onCancel={() => setShowAddLocation(false)}
                  />
                )}

                {filteredLocations.length === 0 && !showAddLocation ? (
                  <div className="flex flex-col items-center justify-center py-16">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                      <MapPin size={24} className="text-slate-300" />
                    </div>
                    <p className="text-slate-600 font-semibold">
                      {locationSearch ? 'No locations match your search.' : 'No locations yet.'}
                    </p>
                    {!locationSearch && (
                      <p className="text-sm text-slate-400 mt-1 mb-4">
                        Add locations where equipment and work is tracked.
                      </p>
                    )}
                    {!locationSearch && (
                      <button
                        onClick={() => setShowAddLocation(true)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
                      >
                        <Plus size={14} /> Add First Location
                      </button>
                    )}
                  </div>
                ) : (
                  filteredLocations.map((loc) => {
                    const locUsers = getLocationUsers(loc.id);
                    return (
                      <div key={loc.id}>
                        {editingLocationId === loc.id ? (
                          <EditLocationForm
                            location={loc}
                            onSaved={handleLocationSaved}
                            onCancel={() => setEditingLocationId(null)}
                          />
                        ) : (
                          <div className="bg-white rounded-xl border border-slate-100 p-4 group hover:border-slate-200 hover:shadow-sm transition-all">
                            <div className="flex items-start gap-4">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-sm flex-shrink-0 mt-0.5">
                                <Wrench size={16} className="text-white" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-slate-800 text-sm">{loc.name}</p>
                                  {loc.subcategory && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                                      <Tag size={9} />{loc.subcategory}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                                  {loc.description && (
                                    <p className="text-xs text-slate-400 truncate max-w-xs">{loc.description}</p>
                                  )}
                                  {loc.notification_email && (
                                    <p className="text-xs text-slate-400 flex items-center gap-1">
                                      <Mail size={10} />{loc.notification_email}
                                    </p>
                                  )}
                                  {!loc.description && !loc.notification_email && (
                                    <p className="text-xs text-slate-300 italic">No description or alert email</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                <button
                                  onClick={() => { setEditingLocationId(loc.id); setShowAddLocation(false); }}
                                  className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit location"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => handleDeleteLocation(loc)}
                                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Delete location"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            {/* Users assigned to this location */}
                            <div className="mt-3 pt-3 border-t border-slate-50 flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 shrink-0">
                                <Users size={11} /> Users:
                              </span>
                              {locUsers.length === 0 ? (
                                <span className="text-[11px] text-slate-300 italic">None assigned</span>
                              ) : (
                                locUsers.map((u) => <UserChip key={u.id} user={u} />)
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
