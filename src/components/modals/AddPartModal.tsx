import { useState } from 'react';
import ModalBase from './ModalBase';
import ImageUpload from '../ImageUpload';
import { insertPart, updatePart, uploadItemImage } from '../../lib/queries';
import type { Part } from '../../lib/types';

interface Props {
  part?: Part | null;
  onClose: () => void;
  onAdded: (part: Part) => void;
}

const UNITS = ['each', 'pair', 'set', 'ft', 'm', 'gal', 'L', 'lb', 'kg', 'box', 'roll'];

const INTERVALS: { days: number; label: string }[] = [
  { days: 0,   label: 'No schedule' },
  { days: 1,   label: 'Daily' },
  { days: 7,   label: 'Weekly' },
  { days: 14,  label: 'Bi-Weekly' },
  { days: 30,  label: 'Monthly' },
  { days: 90,  label: 'Quarterly' },
  { days: 180, label: 'Semi-Annual' },
  { days: 365, label: 'Annual' },
];

export default function AddPartModal({ part, onClose, onAdded }: Props) {
  const isEdit = !!part;
  const [form, setForm] = useState({
    name: part?.name ?? '',
    part_number: part?.part_number ?? '',
    description: part?.description ?? '',
    unit: part?.unit ?? 'each',
    inspection_interval_days: part?.inspection_interval_days ?? 0,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(part?.image_url ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleImageChange = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : (part?.image_url ?? null));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      let image_url = part?.image_url ?? null;
      if (imageFile) image_url = await uploadItemImage(imageFile);
      else if (imagePreview === null) image_url = null;

      const saved = isEdit
        ? await updatePart(part.id, { ...form, image_url })
        : await insertPart({ ...form, image_url });
      onAdded(saved);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to ${isEdit ? 'update' : 'add'} part`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title={isEdit ? 'Edit Part' : 'Add New Part to Catalog'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ImageUpload previewUrl={imagePreview} onChange={handleImageChange} />
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Part Name *</label>
          <input
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Drive Belt 5/8 x 48"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Part Number</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="OEM or internal #"
              value={form.part_number}
              onChange={(e) => setForm({ ...form, part_number: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Unit</label>
            <select
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            >
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Inspection / Lubrication Schedule
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {INTERVALS.map(({ days, label }) => (
              <button
                key={days}
                type="button"
                onClick={() => setForm({ ...form, inspection_interval_days: days })}
                className={`py-2 px-1 text-xs font-medium rounded-lg border-2 transition-colors text-center ${
                  form.inspection_interval_days === days
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {form.inspection_interval_days > 0 && (
            <p className="text-xs text-blue-600 mt-1.5">
              Parts assigned to equipment will appear red and trigger alerts when this schedule is missed.
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={3}
            placeholder="Part description, specs, notes..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Part'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
