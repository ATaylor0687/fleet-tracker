import { useEffect, useState } from 'react';
import {
  ChevronLeft, Users, MapPin, Plus, X, Building2, Copy, Check, Shield,
  Eye, EyeOff, UserPlus, Lock, Mail, User,
} from 'lucide-react';
import {
  fetchAllUsers, fetchLocations, updateUserRole, fetchUserAssignments,
  assignUserToLocation, removeUserLocationAssignment, adminCreateUser,
} from '../lib/queries';
import { useAuth } from '../lib/auth';
import type { UserProfile, Location, UserLocationAssignment } from '../lib/types';

interface Props {
  onBack: () => void;
}

interface CreateUserForm {
  displayName: string;
  email: string;
  password: string;
  role: 'admin' | 'user';
  locationIds: string[];
}

const EMPTY_FORM: CreateUserForm = {
  displayName: '',
  email: '',
  password: '',
  role: 'user',
  locationIds: [],
};

export default function UserManagementPage({ onBack }: Props) {
  const { company, profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [assignments, setAssignments] = useState<Record<string, UserLocationAssignment[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [roleError, setRoleError] = useState('');

  // Create user modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<CreateUserForm>(EMPTY_FORM);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const [usersData, locationsData] = await Promise.all([
      fetchAllUsers(),
      fetchLocations(),
    ]);
    setUsers(usersData);
    setLocations(locationsData);
    setLoading(false);
  };

  const loadUserAssignments = async (userId: string) => {
    const data = await fetchUserAssignments(userId);
    setAssignments((prev) => ({ ...prev, [userId]: data }));
  };

  const adminCount = users.filter((u) => u.role === 'admin').length;
  const adminLimit = 5;

  const handleRoleChange = async (userId: string, newRole: 'admin' | 'user') => {
    if (newRole === 'admin' && adminCount >= adminLimit) {
      setRoleError(`Admin limit reached (${adminLimit} max). Demote an existing admin first.`);
      setTimeout(() => setRoleError(''), 4000);
      return;
    }
    setRoleError('');
    try {
      const updated = await updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
    } catch (err: unknown) {
      setRoleError(err instanceof Error ? err.message : 'Failed to update role');
      setTimeout(() => setRoleError(''), 4000);
    }
  };

  const handleAssignLocation = async (locationId: string) => {
    if (!selectedUser) return;
    try {
      await assignUserToLocation(selectedUser.id, locationId);
      await loadUserAssignments(selectedUser.id);
      setShowAssignModal(false);
    } catch (err) {
      console.error('Failed to assign location:', err);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string, userId: string) => {
    if (!confirm('Remove this location assignment?')) return;
    try {
      await removeUserLocationAssignment(assignmentId);
      await loadUserAssignments(userId);
    } catch (err) {
      console.error('Failed to remove assignment:', err);
    }
  };

  const toggleUserExpand = async (user: UserProfile) => {
    if (selectedUser?.id === user.id) {
      setSelectedUser(null);
    } else {
      setSelectedUser(user);
      if (!assignments[user.id]) {
        await loadUserAssignments(user.id);
      }
    }
  };

  const copyCode = () => {
    if (company?.code) {
      navigator.clipboard.writeText(company.code);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const assignedLocationIds = selectedUser
    ? (assignments[selectedUser.id] || []).map((a) => a.location_id)
    : [];
  const availableLocations = locations.filter((l) => !assignedLocationIds.includes(l.id));

  const toggleCreateLocation = (locId: string) => {
    setCreateForm((prev) => ({
      ...prev,
      locationIds: prev.locationIds.includes(locId)
        ? prev.locationIds.filter((id) => id !== locId)
        : [...prev.locationIds, locId],
    }));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.email.trim() || !createForm.password.trim()) return;
    if (createForm.password.length < 6) {
      setCreateError('Password must be at least 6 characters.');
      return;
    }
    if (createForm.role === 'admin' && adminCount >= adminLimit) {
      setCreateError(`Admin limit (${adminLimit}) reached. Demote an existing admin first.`);
      return;
    }
    setCreateLoading(true);
    setCreateError('');
    try {
      await adminCreateUser({
        email: createForm.email.trim(),
        password: createForm.password,
        displayName: createForm.displayName.trim(),
        role: createForm.role,
        locationIds: createForm.locationIds,
      });
      setShowCreateModal(false);
      setCreateForm(EMPTY_FORM);
      setShowPw(false);
      await loadData();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-100 px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <ChevronLeft size={16} /> Back to Settings
        </button>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-sm">
              <Users size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">User Management</h1>
              <p className="text-sm text-slate-500">Manage user roles and location assignments</p>
            </div>
          </div>
          <button
            onClick={() => { setShowCreateModal(true); setCreateError(''); setCreateForm(EMPTY_FORM); setShowPw(false); }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
          >
            <UserPlus size={15} />
            Create User
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50 space-y-5">
        {/* Company Info Card */}
        {company && (
          <div className="bg-white rounded-xl border border-slate-100 p-5">
            <div className="flex items-center gap-2 mb-4">
              <Building2 size={16} className="text-blue-500" />
              <h2 className="text-sm font-semibold text-slate-700">Company Information</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-400 mb-1">Company Name</p>
                <p className="text-sm font-semibold text-slate-800">{company.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">Join Code</p>
                <div className="flex items-center gap-2">
                  <code className="text-sm font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded tracking-widest">
                    {company.code}
                  </code>
                  <button onClick={copyCode} className="text-slate-400 hover:text-blue-600 transition-colors" title="Copy code">
                    {codeCopied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">Admin Slots</p>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {Array.from({ length: adminLimit }).map((_, i) => (
                      <div key={i} className={`w-4 h-4 rounded-sm ${i < adminCount ? 'bg-blue-500' : 'bg-slate-200'}`} />
                    ))}
                  </div>
                  <span className="text-sm font-semibold text-slate-700">{adminCount}/{adminLimit}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {adminCount >= adminLimit
                    ? <span className="text-amber-600 font-medium">Admin limit reached</span>
                    : `${adminLimit - adminCount} slot${adminLimit - adminCount !== 1 ? 's' : ''} remaining`}
                </p>
              </div>
            </div>
          </div>
        )}

        {roleError && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg flex items-center gap-2">
            <Shield size={14} />
            {roleError}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
            <Users size={32} className="text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 font-medium">No users yet</p>
            <p className="text-sm text-slate-400 mt-1">Use Create User above to add team members</p>
          </div>
        ) : (
          <div className="space-y-3">
            {users.map((user) => {
              const isExpanded = selectedUser?.id === user.id;
              const userAssignments = assignments[user.id] || [];
              const isCurrentUser = user.id === profile?.id;
              return (
                <div key={user.id} className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                  <button
                    onClick={() => toggleUserExpand(user)}
                    className="w-full p-4 flex items-center gap-4 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-slate-600">
                        {(user.display_name || user.email)[0].toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-800 truncate">
                          {user.display_name || user.email}
                        </p>
                        {isCurrentUser && (
                          <span className="text-xs bg-blue-100 text-blue-600 font-medium px-1.5 py-0.5 rounded flex-shrink-0">You</span>
                        )}
                      </div>
                      {user.display_name && (
                        <p className="text-xs text-slate-400 truncate">{user.email}</p>
                      )}
                      <p className="text-xs text-slate-400">Added {formatDate(user.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        user.role === 'admin' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {user.role === 'admin' ? 'Admin' : 'User'}
                      </span>
                      {user.role !== 'admin' && (
                        <span className="text-xs text-slate-400">
                          {userAssignments.length} location{userAssignments.length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 border-t border-slate-100 bg-slate-50">
                      <div className="pt-4">
                        <label className="block text-xs font-medium text-slate-500 mb-2">User Role</label>
                        <select
                          value={user.role}
                          onChange={(e) => handleRoleChange(user.id, e.target.value as 'admin' | 'user')}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                          <option value="user">User — restricted to assigned locations</option>
                          <option value="admin">Admin — full access to all locations</option>
                        </select>
                        {adminCount >= adminLimit && user.role !== 'admin' && (
                          <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                            <Shield size={11} /> Cannot promote — admin limit ({adminLimit}) reached
                          </p>
                        )}
                      </div>

                      {user.role !== 'admin' && (
                        <div className="mt-4">
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-medium text-slate-500">Assigned Locations</label>
                            {availableLocations.length > 0 && (
                              <button
                                onClick={() => setShowAssignModal(true)}
                                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
                              >
                                <Plus size={12} /> Add Location
                              </button>
                            )}
                          </div>
                          {userAssignments.length === 0 ? (
                            <p className="text-sm text-slate-400 italic">No locations assigned</p>
                          ) : (
                            <div className="space-y-2">
                              {userAssignments.map((a) => (
                                <div key={a.id} className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-3 py-2">
                                  <div className="flex items-center gap-2">
                                    <MapPin size={14} className="text-slate-400" />
                                    <span className="text-sm text-slate-700">{a.location?.name}</span>
                                  </div>
                                  <button
                                    onClick={() => handleRemoveAssignment(a.id, user.id)}
                                    className="text-slate-400 hover:text-red-500 transition-colors"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assign Location Modal */}
      {showAssignModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-5">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Assign Location</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {availableLocations.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => handleAssignLocation(loc.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-left"
                >
                  <MapPin size={16} className="text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">{loc.name}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowAssignModal(false)}
              className="w-full mt-4 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
                    <UserPlus size={16} className="text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">Create New User</h3>
                    <p className="text-xs text-slate-500">User will be added to {company?.name ?? 'your company'}</p>
                  </div>
                </div>
                <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="space-y-4">
                {/* Display Name */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                  <div className="relative">
                    <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={createForm.displayName}
                      onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Jane Smith"
                      autoFocus
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email Address *</label>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="jane@company.com"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Temporary Password *</label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Min 6 characters"
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Share this password with the user — they can change it after signing in.</p>
                </div>

                {/* Role */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Role</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['user', 'admin'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setCreateForm({ ...createForm, role: r })}
                        className={`py-2.5 px-3 rounded-lg border-2 text-sm font-medium transition-colors text-left ${
                          createForm.role === r
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-semibold capitalize">{r}</div>
                        <div className="text-xs mt-0.5 font-normal">
                          {r === 'admin' ? 'Full access to all locations' : 'Restricted to assigned locations'}
                        </div>
                      </button>
                    ))}
                  </div>
                  {createForm.role === 'admin' && adminCount >= adminLimit && (
                    <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                      <Shield size={11} /> Admin limit ({adminLimit}) reached — demote an existing admin first
                    </p>
                  )}
                </div>

                {/* Location assignments (only for non-admin users) */}
                {createForm.role === 'user' && locations.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Location Access
                      <span className="text-slate-400 font-normal ml-1">(optional — assign later if needed)</span>
                    </label>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto border border-slate-200 rounded-lg p-2">
                      {locations.map((loc) => {
                        const checked = createForm.locationIds.includes(loc.id);
                        return (
                          <label
                            key={loc.id}
                            className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors ${
                              checked ? 'bg-blue-50 border border-blue-200' : 'hover:bg-slate-50 border border-transparent'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCreateLocation(loc.id)}
                              className="rounded text-blue-600"
                            />
                            <MapPin size={13} className={checked ? 'text-blue-500' : 'text-slate-400'} />
                            <span className={`text-sm ${checked ? 'text-blue-700 font-medium' : 'text-slate-700'}`}>
                              {loc.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {createError && (
                  <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{createError}</p>
                )}

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createLoading}
                    className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {createLoading ? 'Creating...' : 'Create User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
