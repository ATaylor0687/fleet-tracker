import { useState } from 'react';
import ModalBase from './ModalBase';
import { insertEquipmentPart } from '../../lib/queries';
import type { Part } from '../../lib/types';

interface Props {
  equipmentId: string;
  parts: Part[];
  onClose: () => void;
  onAssigned: () => void;
}

export default function AssignPartModal({ equipmentId, parts, onClose, onAssigned }: Props) {
  const [partId, setPartId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partId) return;
    setLoading(true);
    setError('');
    try {
      await insertEquipmentPart({ equipment_id: equipmentId, part_id: partId, quantity_needed: quantity, notes });
      onAssigned();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign part');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalBase title="Add Part to Equipment" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Select Part *</label>
          {parts.length === 0 ? (
            <p className="text-sm text-slate-400 italic">No parts in catalog yet. Add parts to the catalog first.</p>
          ) : (
            <select
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
            >
              <option value="">-- Choose a part --</option>
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.part_number ? ` (${p.part_number})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Quantity Needed</label>
          <input
            type="number"
            min={1}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={quantity}
            onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
          <input
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Replace every 6 months"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={loading || !partId} className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
            {loading ? 'Assigning...' : 'Assign Part'}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
