import { useState } from 'react';
import ModalBase from './ModalBase';
import ImageUpload from '../ImageUpload';
import { insertEquipment, uploadItemImage } from '../../lib/queries';
import type { Equipment } from '../../lib/types';

interface Props {
  locationId: string;
  onClose: () => void;
  onAdded: (equipment: Equipment) => void;
}

export default function AddEquipmentModal({ locationId, onClose, onAdded }: Props) {
  const [form, setForm] = useState({ name: '', description: '', model: '', serial_number: '' });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleImageChange = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      let image_url: string | null = null;
      if (imageFile) image_url = await uploadItemImage(imageFile);
      const qr = `EQ-${crypto.randomUUID()}`;
      const eq = await insertEquipment({ ...form, location_id: locationId, qr_code_data: qr, image_url });
      onAdded(eq);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add equipment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title="Add Equipment" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ImageUpload previewUrl={imagePreview} onChange={handleImageChange} />
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Equipment Name *</label>
          <input
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Conveyor Belt Motor A"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoFocus
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={3}
            placeholder="Brief description of this equipment"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Model</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Model number"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Serial Number</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Serial number"
              value={form.serial_number}
              onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
            />
          </div>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Adding...' : 'Add Equipment'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
