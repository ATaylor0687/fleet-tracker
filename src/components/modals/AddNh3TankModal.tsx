import { useState } from 'react';
import { X, FlaskConical, Loader2 } from 'lucide-react';
import { insertNh3Tank, updateNh3Tank, uploadItemImage } from '../../lib/queries';
import type { Nh3Tank } from '../../lib/types';
import ImageUpload from '../ImageUpload';

interface Props {
  locationId: string;
  companyId: string | null;
  tank: Nh3Tank | null;
  onClose: () => void;
  onSaved: (tank: Nh3Tank) => void;
}

export default function AddNh3TankModal({ locationId, companyId, tank, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: tank?.name ?? '',
    tank_number: tank?.tank_number ?? '',
    size_gallons: tank?.size_gallons != null ? String(tank.size_gallons) : '',
    bearing_info: tank?.bearing_info ?? '',
    tire_info: tank?.tire_info ?? '',
    is_painted: tank?.is_painted ?? false,
    painted_date: tank?.painted_date ?? '',
    last_valve_check: tank?.last_valve_check ?? '',
    valve_check_notes: tank?.valve_check_notes ?? '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(tank?.image_url ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (field: string, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleImageChange = (file: File | null) => {
    setImageFile(file);
    if (file) setImagePreview(URL.createObjectURL(file));
    else setImagePreview(tank?.image_url ?? null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      let imageUrl = tank?.image_url ?? null;
      if (imageFile) imageUrl = await uploadItemImage(imageFile);

      const payload = {
        name: form.name.trim(),
        tank_number: form.tank_number.trim(),
        size_gallons: form.size_gallons ? parseFloat(form.size_gallons) : null,
        bearing_info: form.bearing_info.trim(),
        tire_info: form.tire_info.trim(),
        is_painted: form.is_painted,
        painted_date: form.painted_date || null,
        last_valve_check: form.last_valve_check || null,
        valve_check_notes: form.valve_check_notes.trim(),
        image_url: imageUrl,
      };

      if (tank) {
        const updated = await updateNh3Tank(tank.id, payload);
        onSaved(updated);
      } else {
        const created = await insertNh3Tank({ ...payload, location_id: locationId, company_id: companyId });
        onSaved(created);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save tank');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center">
              <FlaskConical size={18} className="text-green-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                {tank ? 'Edit NH3 Tank' : 'Add NH3 Tank'}
              </h2>
              <p className="text-xs text-slate-400">Anhydrous ammonia tank record</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Basic info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tank Name / Identifier *</label>
              <input
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="e.g. Tank A, North Tank"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tank Number</label>
              <input
                value={form.tank_number}
                onChange={(e) => set('tank_number', e.target.value)}
                placeholder="e.g. T-001"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Size (Gallons)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={form.size_gallons}
                onChange={(e) => set('size_gallons', e.target.value)}
                placeholder="e.g. 1000"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Bearing & Tire info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Bearing Info</label>
              <textarea
                value={form.bearing_info}
                onChange={(e) => set('bearing_info', e.target.value)}
                placeholder="Bearing type, specs, dates..."
                rows={3}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tire Info</label>
              <textarea
                value={form.tire_info}
                onChange={(e) => set('tire_info', e.target.value)}
                placeholder="Tire size, PSI, replacement dates..."
                rows={3}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
              />
            </div>
          </div>

          {/* Paint status */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Paint Status</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => set('is_painted', !form.is_painted)}
                className="flex items-center gap-2"
              >
                <div className={`w-10 h-6 rounded-full relative transition-colors ${form.is_painted ? 'bg-green-500' : 'bg-slate-300'}`}>
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${form.is_painted ? 'left-5' : 'left-1'}`} />
                </div>
                <span className={`text-sm font-medium ${form.is_painted ? 'text-green-700' : 'text-slate-500'}`}>
                  {form.is_painted ? 'Painted' : 'Not painted'}
                </span>
              </button>
              {form.is_painted && (
                <div className="flex items-center gap-2 flex-1">
                  <label className="text-xs text-slate-500 whitespace-nowrap">Date painted:</label>
                  <input
                    type="date"
                    value={form.painted_date}
                    onChange={(e) => set('painted_date', e.target.value)}
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Valve check */}
          <div className="bg-slate-50 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Valve Check</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Last valve check date</label>
                <input
                  type="date"
                  value={form.last_valve_check}
                  onChange={(e) => set('last_valve_check', e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Valve check notes</label>
                <input
                  value={form.valve_check_notes}
                  onChange={(e) => set('valve_check_notes', e.target.value)}
                  placeholder="Notes from last check..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>
          </div>

          {/* Image */}
          <div>
            <ImageUpload
              previewUrl={imagePreview}
              onChange={handleImageChange}
              label="Tank Photo"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !form.name.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <FlaskConical size={15} />}
              {tank ? 'Save Changes' : 'Add Tank'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
