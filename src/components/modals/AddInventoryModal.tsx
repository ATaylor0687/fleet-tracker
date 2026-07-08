import { useState } from 'react';
import ModalBase from './ModalBase';
import { insertInventoryItem } from '../../lib/queries';
import type { Part } from '../../lib/types';

interface Props {
  locationId: string;
  parts: Part[];
  onClose: () => void;
  onAdded: () => void;
}

export default function AddInventoryModal({ locationId, parts, onClose, onAdded }: Props) {
  const [partId, setPartId] = useState('');
  const [quantity, setQuantity] = useState(0);
  const [reorderPoint, setReorderPoint] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partId) return;
    setLoading(true);
    setError('');
    try {
      await insertInventoryItem({ location_id: locationId, part_id: partId, quantity_available: quantity, reorder_point: reorderPoint });
      onAdded();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add inventory item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title="Add Inventory Item" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Part *</label>
          {parts.length === 0 ? (
            <p className="text-sm text-slate-400 italic">No parts in catalog. Add parts first.</p>
          ) : (
            <select
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
            >
              <option value="">-- Select a part --</option>
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.part_number ? ` — ${p.part_number}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Quantity On Hand</label>
            <input
              type="number"
              min={0}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reorder Point</label>
            <input
              type="number"
              min={0}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={reorderPoint}
              onChange={(e) => setReorderPoint(parseInt(e.target.value) || 0)}
            />
          </div>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading || !partId} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Adding...' : 'Add to Inventory'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
