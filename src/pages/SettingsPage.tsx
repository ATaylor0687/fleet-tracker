import { User, Users, LogOut, Shield } from 'lucide-react';
import { useAuth } from '../lib/auth';
import UserManagementPage from './UserManagementPage';
import { useState } from 'react';

interface Props {
  onBack: () => void;
}

export default function SettingsPage({ onBack }: Props) {
  const { profile, signOut, isAdmin } = useAuth();
  const [showUserManagement, setShowUserManagement] = useState(false);

  if (showUserManagement) {
    return <UserManagementPage onBack={() => setShowUserManagement(false)} />;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-100 px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <path d="M15 19l-7-7 7-7" />
          </svg>
          Back to Dashboard
        </button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-500 to-slate-600 flex items-center justify-center shadow-sm">
            <Shield size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Settings</h1>
            <p className="text-sm text-slate-500">Account and system settings</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
        <div className="max-w-lg space-y-4">
          <div className="bg-white rounded-xl border border-slate-100 p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
                <User size={18} className="text-slate-500" />
              </div>
              <div>
                <p className="font-medium text-slate-800">{profile?.email}</p>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  profile?.role === 'admin'
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-slate-100 text-slate-600'
                }`}>
                  {profile?.role === 'admin' ? 'Admin' : 'User'}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              {profile?.role === 'admin'
                ? 'You have full access to all locations and can manage users.'
                : 'You can only access locations assigned to you by an admin.'}
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={() => setShowUserManagement(true)}
              className="w-full bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-3 hover:border-blue-200 hover:shadow-sm transition-all text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                <Users size={18} className="text-purple-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-800">User Management</p>
                <p className="text-xs text-slate-500">Manage roles and location assignments</p>
              </div>
            </button>
          )}

          <button
            onClick={signOut}
            className="w-full bg-white rounded-xl border border-red-100 p-4 flex items-center gap-3 hover:border-red-200 hover:bg-red-50 transition-all text-left"
          >
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
              <LogOut size={18} className="text-red-500" />
            </div>
            <div>
              <p className="font-medium text-red-600">Sign Out</p>
              <p className="text-xs text-slate-500">Log out of your account</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
