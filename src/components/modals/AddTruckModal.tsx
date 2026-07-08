import { useState, useEffect } from 'react';
import ModalBase from './ModalBase';
import ImageUpload from '../ImageUpload';
import { insertPoweredTruck, updatePoweredTruck, uploadItemImage } from '../../lib/queries';
import type { PoweredTruck, TruckType } from '../../lib/types';

interface Props {
  locationId: string;
  companyId: string | null;
  truck?: PoweredTruck | null;
  onClose: () => void;
  onSaved: (truck: PoweredTruck) => void;
}

const TRUCK_TYPES: { value: TruckType; label: string }[] = [
  { value: 'forklift', label: 'Forklift' },
  { value: 'wheel_loader', label: 'Wheel Loader' },
  { value: 'skid_steer', label: 'Skid Steer' },
];

export default function AddTruckModal({ locationId, companyId, truck, onClose, onSaved }: Props) {
  const isEdit = !!truck;
  const [form, setForm] = useState({
    name: '',
    truck_type: 'forklift' as TruckType,
    make: '',
    model: '',
    serial_number: '',
    year: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (truck) {
      setForm({
        name: truck.name,
        truck_type: truck.truck_type,
        make: truck.make ?? '',
        model: truck.model ?? '',
        serial_number: truck.serial_number ?? '',
        year: truck.year ? String(truck.year) : '',
      });
      setImagePreview(truck.image_url ?? null);
    }
  }, [truck]);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleImageChange = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : (truck?.image_url ?? null));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    setError('');
    try {
      let image_url = truck?.image_url ?? null;
      if (imageFile) image_url = await uploadItemImage(imageFile);
      else if (imagePreview === null) image_url = null;

      const yearNum = form.year ? parseInt(form.year) : null;
      if (isEdit && truck) {
        const updated = await updatePoweredTruck(truck.id, {
          name: form.name.trim(),
          make: form.make.trim(),
          model: form.model.trim(),
          serial_number: form.serial_number.trim(),
          year: yearNum,
          image_url,
        });
        onSaved(updated);
      } else {
        const qr = `TRK-${crypto.randomUUID()}`;
        const created = await insertPoweredTruck({
          location_id: locationId,
          company_id: companyId,
          name: form.name.trim(),
          truck_type: form.truck_type,
          make: form.make.trim(),
          model: form.model.trim(),
          serial_number: form.serial_number.trim(),
          year: yearNum,
          qr_code_data: qr,
          image_url,
        });
        onSaved(created);
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save truck');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title={isEdit ? 'Edit Truck' : 'Add Powered Truck'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!isEdit && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Vehicle Type *</label>
            <div className="grid grid-cols-3 gap-2">
              {TRUCK_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set('truck_type', value)}
                  className={`py-2.5 px-3 text-sm font-medium rounded-lg border-2 transition-colors ${
                    form.truck_type === value
                      ? 'border-amber-500 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <ImageUpload previewUrl={imagePreview} onChange={handleImageChange} />

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Unit Name / ID *</label>
          <input
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Forklift #1, Unit 03"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Make</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Toyota, Caterpillar..."
              value={form.make}
              onChange={(e) => set('make', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Model</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Model number"
              value={form.model}
              onChange={(e) => set('model', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Serial Number</label>
            <input
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Serial / VIN"
              value={form.serial_number}
              onChange={(e) => set('serial_number', e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Year</label>
            <input
              type="number"
              min={1970}
              max={new Date().getFullYear() + 1}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="2020"
              value={form.year}
              onChange={(e) => set('year', e.target.value)}
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading || !form.name.trim()}
            className="flex-1 px-4 py-2.5 bg-amber-500 text-white text-sm font-medium rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors">
            {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Truck'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
