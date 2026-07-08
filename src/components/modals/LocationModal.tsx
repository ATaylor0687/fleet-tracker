import { useState, useEffect } from 'react';
import ModalBase from './ModalBase';
import { insertLocation, updateLocation } from '../../lib/queries';
import { useAuth } from '../../lib/auth';
import type { Company, Location } from '../../lib/types';

interface Props {
  location?: Location | null;
  companies?: Company[];
  onClose: () => void;
  onSaved: (location: Location) => void;
}

const SUBCATEGORIES = [
  'Grain Elevator', 'Pump Station', 'Processing Plant', 'Storage Facility',
  'Maintenance Shop', 'Office', 'Warehouse', 'Field Site', 'Terminal', 'Other',
];

export default function LocationModal({ location, companies = [], onClose, onSaved }: Props) {
  const { profile } = useAuth();
  const isEdit = !!location;
  const [form, setForm] = useState({
    name: '',
    description: '',
    notification_email: '',
    subcategory: '',
    company_id: '' as string,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (location) {
      setForm({
        name: location.name,
        description: location.description || '',
        notification_email: location.notification_email || '',
        subcategory: location.subcategory || '',
        company_id: location.company_id || '',
      });
    } else {
      setForm((f) => ({ ...f, company_id: profile?.company_id || '' }));
    }
  }, [location, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const companyId = form.company_id || null;
      if (isEdit && location) {
        const updated = await updateLocation(location.id, {
          name: form.name,
          description: form.description,
          notification_email: form.notification_email,
          subcategory: form.subcategory,
          company_id: companyId,
        });
        onSaved(updated);
      } else {
        const loc = await insertLocation(
          form.name, form.description, form.notification_email,
          form.subcategory, companyId
        );
        onSaved(loc);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to ${isEdit ? 'update' : 'add'} location`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title={isEdit ? 'Edit Location' : 'Add New Location'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Location Name *</label>
          <input
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Grain Elevator North, Pump Station 2"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        {companies.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Company</label>
            <select
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              value={form.company_id}
              onChange={(e) => setForm({ ...form, company_id: e.target.value })}
            >
              <option value="">-- No company (unassigned) --</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Category / Type</label>
          <select
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            value={form.subcategory}
            onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
          >
            <option value="">-- Select category (optional) --</option>
            {SUBCATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={3}
            placeholder="Brief description of this location"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Low Inventory Alert Email</label>
          <input
            type="email"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="alerts@example.com"
            value={form.notification_email}
            onChange={(e) => setForm({ ...form, notification_email: e.target.value })}
          />
          <p className="text-xs text-slate-400 mt-1">Receives an email when any part falls to or below its reorder point.</p>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Location'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
