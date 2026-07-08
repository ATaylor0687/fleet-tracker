import { useEffect, useState, useCallback, useRef } from 'react';
import { ChevronLeft, Plus, Wrench, Package, AlertTriangle, Boxes, QrCode, Pencil, Trash2, ClipboardList, TrendingUp, TrendingDown, Minus, Truck, Bell, FlaskConical } from 'lucide-react';
import { fetchEquipment, fetchInventory, fetchAllParts, fetchInventoryLogs, updateInventoryQuantity, deleteInventoryItem, deleteEquipment, fetchPoweredTrucks, fetchEquipmentPartsByEquipmentIds, fetchNh3Tanks } from '../lib/queries';
import { supabase } from '../lib/supabase';
import { useFeatures } from '../lib/auth';
import type { Equipment, EquipmentPartWithEquipment, InventoryItem, InventoryLog, Location, Nh3Tank, Part, PoweredTruck } from '../lib/types';
import EquipmentModal from '../components/modals/EquipmentModal';
import AddInventoryModal from '../components/modals/AddInventoryModal';
import AddPartModal from '../components/modals/AddPartModal';
import AddTruckModal from '../components/modals/AddTruckModal';
import TruckQRModal from '../components/modals/TruckQRModal';
import AddNh3TankModal from '../components/modals/AddNh3TankModal';

interface Props {
  location: Location;
  onBack: () => void;
  onSelectEquipment: (equipment: Equipment) => void;
  onSelectTruck: (truck: PoweredTruck) => void;
  onSelectNh3Tank: (tank: Nh3Tank) => void;
}

function getOverdueParts(parts: EquipmentPartWithEquipment[]): EquipmentPartWithEquipment[] {
  const now = Date.now();
  return parts.filter((ep) => {
    const interval = ep.part?.inspection_interval_days ?? 0;
    if (!interval) return false;
    const intervalMs = interval * 24 * 60 * 60 * 1000;
    const lastMs = ep.last_inspected_at ? new Date(ep.last_inspected_at).getTime() : 0;
    return now - lastMs > intervalMs;
  });
}

export default function LocationPage({ location, onBack, onSelectEquipment, onSelectTruck, onSelectNh3Tank }: Props) {
  const features = useFeatures();
  const [tab, setTab] = useState<'equipment' | 'trucks' | 'nh3' | 'inventory' | 'log'>('equipment');
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [trucks, setTrucks] = useState<PoweredTruck[]>([]);
  const [nh3Tanks, setNh3Tanks] = useState<Nh3Tank[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [allParts, setAllParts] = useState<Part[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [editingQty, setEditingQty] = useState<string | null>(null);
  const [editQtyValue, setEditQtyValue] = useState(0);
  const [overdueParts, setOverdueParts] = useState<EquipmentPartWithEquipment[]>([]);

  const [showEquipmentModal, setShowEquipmentModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [showAddPart, setShowAddPart] = useState(false);
  const [showAddTruck, setShowAddTruck] = useState(false);
  const [truckQRTarget, setTruckQRTarget] = useState<PoweredTruck | null>(null);
  const [showAddNh3Tank, setShowAddNh3Tank] = useState(false);

  const notifyRef = useRef(false);

  const sendOverdueNotification = useCallback(async (
    overdueList: EquipmentPartWithEquipment[]
  ) => {
    if (!location.notification_email || overdueList.length === 0) return;
    const key = `overdue_notified_${location.id}`;
    const lastNotified = localStorage.getItem(key);
    const now = Date.now();
    if (lastNotified && now - parseInt(lastNotified) < 24 * 60 * 60 * 1000) return;

    try {
      const INTERVAL_LABELS: Record<number, string> = {
        1: 'Daily', 7: 'Weekly', 14: 'Bi-Weekly',
        30: 'Monthly', 90: 'Quarterly', 180: 'Semi-Annual', 365: 'Annual',
      };
      const overduePayload = overdueList.map((ep) => {
        const interval = ep.part?.inspection_interval_days ?? 0;
        const lastMs = ep.last_inspected_at ? new Date(ep.last_inspected_at).getTime() : 0;
        const overdueDays = Math.floor((now - lastMs - interval * 86400000) / 86400000);
        return {
          equipmentName: ep.equipment?.name ?? 'Unknown equipment',
          partName: ep.part?.name ?? 'Unknown part',
          intervalLabel: INTERVAL_LABELS[interval] ?? `Every ${interval} days`,
          lastInspectedAt: ep.last_inspected_at
            ? new Date(ep.last_inspected_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Never',
          overdueDays: Math.max(0, overdueDays),
        };
      });

      await supabase.functions.invoke('notify-overdue-inspections', {
        body: {
          locationName: location.name,
          notificationEmail: location.notification_email,
          overdueParts: overduePayload,
        },
      });
      localStorage.setItem(key, String(now));
    } catch {
      // Notification failure is non-fatal
    }
  }, [location]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [eq, inv, parts, trks, nh3] = await Promise.all([
      fetchEquipment(location.id),
      fetchInventory(location.id),
      fetchAllParts(),
      fetchPoweredTrucks(location.id),
      fetchNh3Tanks(location.id),
    ]);
    setEquipment(eq);
    setInventory(inv);
    setAllParts(parts);
    setTrucks(trks);
    setNh3Tanks(nh3);
    setLoading(false);

    // Check for overdue inspection parts after equipment loads
    if (eq.length > 0) {
      try {
        const equipmentParts = await fetchEquipmentPartsByEquipmentIds(eq.map((e) => e.id));
        const overdue = getOverdueParts(equipmentParts);
        setOverdueParts(overdue);
        if (!notifyRef.current && overdue.length > 0) {
          notifyRef.current = true;
          sendOverdueNotification(overdue);
        }
      } catch {
        // Non-fatal
      }
    } else {
      setOverdueParts([]);
    }
  }, [location.id, sendOverdueNotification]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    const l = await fetchInventoryLogs(location.id);
    setLogs(l);
    setLogsLoading(false);
  }, [location.id]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (tab === 'log') loadLogs();
  }, [tab, loadLogs]);

  const handleUpdateQty = async (item: InventoryItem) => {
    await updateInventoryQuantity(item.id, editQtyValue);
    setInventory((prev) => prev.map((i) => i.id === item.id ? { ...i, quantity_available: editQtyValue } : i));
    setEditingQty(null);
    if (tab === 'log') loadLogs();
  };

  const handleDeleteInventory = async (id: string) => {
    if (!confirm('Remove this item from inventory?')) return;
    await deleteInventoryItem(id);
    setInventory((prev) => prev.filter((i) => i.id !== id));
  };

  const handleEditEquipment = (eq: Equipment, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingEquipment(eq);
    setShowEquipmentModal(true);
  };

  const handleDeleteEquipment = async (eq: Equipment, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Delete "${eq.name}"? This will also delete all associated parts and maintenance logs.`)) return;
    await deleteEquipment(eq.id);
    setEquipment((prev) => prev.filter((item) => item.id !== eq.id));
  };

  const handleEquipmentSaved = (eq: Equipment) => {
    if (editingEquipment) {
      setEquipment((prev) => prev.map((item) => (item.id === eq.id ? eq : item)));
    } else {
      setEquipment((prev) => [...prev, eq]);
    }
    setEditingEquipment(null);
  };

  const lowStockItems = inventory.filter((i) => i.quantity_available <= i.reorder_point);

  const formatDateTime = (d: string) =>
    new Date(d).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });

  const groupedLogs = logs.reduce<Record<string, InventoryLog[]>>((acc, log) => {
    const date = new Date(log.created_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    if (!acc[date]) acc[date] = [];
    acc[date].push(log);
    return acc;
  }, {});

  // Group overdue parts by equipment
  const overdueByEquipment = overdueParts.reduce<Record<string, { name: string; parts: EquipmentPartWithEquipment[] }>>((acc, ep) => {
    const eqId = ep.equipment_id;
    if (!acc[eqId]) acc[eqId] = { name: ep.equipment?.name ?? 'Unknown', parts: [] };
    acc[eqId].parts.push(ep);
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-100 px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3 transition-colors">
          <ChevronLeft size={16} /> All Locations
        </button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">{location.name}</h1>
            {location.description && <p className="text-sm text-slate-500 mt-0.5">{location.description}</p>}
          </div>
          <div className="flex gap-3 text-center">
            <div className="bg-blue-50 rounded-xl px-4 py-2">
              <p className="text-xl font-bold text-blue-600">{equipment.length}</p>
              <p className="text-xs text-blue-500">Equipment</p>
            </div>
            <div className="bg-amber-50 rounded-xl px-4 py-2">
              <p className="text-xl font-bold text-amber-600">{trucks.length}</p>
              <p className="text-xs text-amber-500">Trucks</p>
            </div>
            {features.nh3 && (
              <div className="bg-green-50 rounded-xl px-4 py-2">
                <p className="text-xl font-bold text-green-600">{nh3Tanks.length}</p>
                <p className="text-xs text-green-500">NH3 Tanks</p>
              </div>
            )}
            <div className="bg-slate-50 rounded-xl px-4 py-2">
              <p className="text-xl font-bold text-slate-600">{inventory.length}</p>
              <p className="text-xs text-slate-500">Parts Tracked</p>
            </div>
            {overdueParts.length > 0 && (
              <div className="bg-red-50 rounded-xl px-4 py-2 border border-red-100">
                <p className="text-xl font-bold text-red-600">{overdueParts.length}</p>
                <p className="text-xs text-red-500">Overdue</p>
              </div>
            )}
            {lowStockItems.length > 0 && (
              <div className="bg-amber-50 rounded-xl px-4 py-2">
                <p className="text-xl font-bold text-amber-600">{lowStockItems.length}</p>
                <p className="text-xs text-amber-500">Low Stock</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-1 px-6 pt-4 border-b border-slate-100 bg-white">
        {([
          { key: 'equipment', label: 'Equipment', icon: <Wrench size={14} />, show: true },
          { key: 'trucks',    label: 'Powered Trucks', icon: <Truck size={14} />, show: features.poweredTrucks },
          { key: 'nh3',       label: 'NH3 / Anhydrous', icon: <FlaskConical size={14} />, show: features.nh3 },
          { key: 'inventory', label: 'Inventory', icon: <Boxes size={14} />, show: features.inventory },
          { key: 'log',       label: 'Inventory Log', icon: <ClipboardList size={14} />, show: features.inventory },
        ] as const).filter(({ show }) => show).map(({ key, label, icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Overdue inspection banner */}
            {overdueParts.length > 0 && tab === 'equipment' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                    <Bell size={15} className="text-red-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-red-700">
                      {overdueParts.length} part{overdueParts.length !== 1 ? 's' : ''} overdue for inspection / lubrication
                    </p>
                    <p className="text-xs text-red-500 mt-0.5">
                      {location.notification_email
                        ? `An alert email has been sent to ${location.notification_email}.`
                        : 'Set a notification email on this location to receive alerts.'}
                    </p>
                    <div className="mt-2 space-y-1">
                      {Object.values(overdueByEquipment).map(({ name, parts }) => (
                        <p key={name} className="text-xs text-red-600">
                          <span className="font-semibold">{name}:</span>{' '}
                          {parts.map((ep) => ep.part?.name ?? '').join(', ')}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'equipment' ? (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-700">Equipment at this location</h2>
                  <button
                    onClick={() => { setEditingEquipment(null); setShowEquipmentModal(true); }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Plus size={12} /> Add Equipment
                  </button>
                </div>

                {equipment.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                    <Wrench size={32} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No equipment added yet</p>
                    <p className="text-sm text-slate-400 mt-1">Add the first piece of equipment to get started</p>
                    <button
                      onClick={() => { setEditingEquipment(null); setShowEquipmentModal(true); }}
                      className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors mx-auto"
                    >
                      <Plus size={14} /> Add Equipment
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {equipment.map((eq) => {
                      const eqOverdueCount = overdueByEquipment[eq.id]?.parts.length ?? 0;
                      return (
                        <div
                          key={eq.id}
                          onClick={() => onSelectEquipment(eq)}
                          className={`bg-white rounded-xl border p-4 flex items-center gap-4 hover:shadow-sm transition-all text-left group cursor-pointer ${
                            eqOverdueCount > 0 ? 'border-red-200 hover:border-red-300' : 'border-slate-100 hover:border-blue-200'
                          }`}
                        >
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                            eqOverdueCount > 0
                              ? 'bg-gradient-to-br from-red-400 to-red-500'
                              : 'bg-gradient-to-br from-blue-500 to-blue-600'
                          }`}>
                            <Wrench size={20} className="text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`font-semibold transition-colors ${
                              eqOverdueCount > 0 ? 'text-red-700 group-hover:text-red-800' : 'text-slate-800 group-hover:text-blue-700'
                            }`}>{eq.name}</p>
                            <div className="flex flex-wrap gap-3 mt-0.5">
                              {eq.model && <span className="text-xs text-slate-400">Model: {eq.model}</span>}
                              {eq.serial_number && <span className="text-xs text-slate-400">S/N: {eq.serial_number}</span>}
                              {eq.description && <span className="text-xs text-slate-400 truncate max-w-xs">{eq.description}</span>}
                            </div>
                          </div>
                          {eqOverdueCount > 0 && (
                            <span className="flex items-center gap-1 text-xs font-bold bg-red-100 text-red-600 px-2.5 py-1 rounded-full flex-shrink-0">
                              <AlertTriangle size={11} /> {eqOverdueCount} overdue
                            </span>
                          )}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => handleEditEquipment(eq, e)}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={(e) => handleDeleteEquipment(eq, e)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 group-hover:text-blue-400 transition-colors flex-shrink-0">
                            <QrCode size={15} />
                            <Package size={15} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : tab === 'trucks' ? (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-700">Powered Trucks at this location</h2>
                  <button
                    onClick={() => setShowAddTruck(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 transition-colors"
                  >
                    <Plus size={12} /> Add Truck
                  </button>
                </div>

                {trucks.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                    <Truck size={32} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No powered trucks added yet</p>
                    <p className="text-sm text-slate-400 mt-1">Add forklifts, wheel loaders, and skid steers for daily pre-use inspections</p>
                    <button
                      onClick={() => setShowAddTruck(true)}
                      className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white text-sm font-medium rounded-lg hover:bg-amber-600 transition-colors mx-auto"
                    >
                      <Plus size={14} /> Add First Truck
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {trucks.map((truck) => {
                      const typeLabel = { forklift: 'Forklift', wheel_loader: 'Wheel Loader', skid_steer: 'Skid Steer' }[truck.truck_type];
                      const typeColor = { forklift: 'bg-amber-100 text-amber-700', wheel_loader: 'bg-blue-100 text-blue-700', skid_steer: 'bg-green-100 text-green-700' }[truck.truck_type];
                      const typeIcon = { forklift: '🚜', wheel_loader: '🏗️', skid_steer: '🚧' }[truck.truck_type];
                      return (
                        <div
                          key={truck.id}
                          onClick={() => onSelectTruck(truck)}
                          className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-4 hover:border-amber-200 hover:shadow-sm transition-all cursor-pointer group"
                        >
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                            <span className="text-xl">{typeIcon}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-800 group-hover:text-amber-700 transition-colors">{truck.name}</p>
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${typeColor}`}>{typeLabel}</span>
                            </div>
                            <div className="flex flex-wrap gap-3 mt-0.5">
                              {truck.make && <span className="text-xs text-slate-400">Make: {truck.make}</span>}
                              {truck.model && <span className="text-xs text-slate-400">Model: {truck.model}</span>}
                              {truck.serial_number && <span className="text-xs text-slate-400">S/N: {truck.serial_number}</span>}
                              {truck.year && <span className="text-xs text-slate-400">{truck.year}</span>}
                            </div>
                          </div>
                          <div>
                          {features.qrCodes && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setTruckQRTarget(truck); }}
                            className="p-2 text-slate-300 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors flex-shrink-0"
                            title="View QR Code"
                          >
                            <QrCode size={16} />
                          </button>
                          )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : tab === 'nh3' ? (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-700">NH3 / Anhydrous Tanks at this location</h2>
                  <button
                    onClick={() => setShowAddNh3Tank(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Plus size={12} /> Add Tank
                  </button>
                </div>

                {nh3Tanks.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                    <FlaskConical size={32} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No NH3 tanks added yet</p>
                    <p className="text-sm text-slate-400 mt-1">Track anhydrous ammonia tanks, sizes, inspections, and maintenance</p>
                    <button
                      onClick={() => setShowAddNh3Tank(true)}
                      className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors mx-auto"
                    >
                      <Plus size={14} /> Add First Tank
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {nh3Tanks.map((tank) => (
                      <div
                        key={tank.id}
                        onClick={() => onSelectNh3Tank(tank)}
                        className="bg-white rounded-xl border border-slate-100 p-4 flex items-center gap-4 hover:border-green-200 hover:shadow-sm transition-all cursor-pointer group"
                      >
                        {tank.image_url ? (
                          <img src={tank.image_url} alt={tank.name} className="w-11 h-11 rounded-xl object-cover flex-shrink-0 border border-slate-100" />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                            <FlaskConical size={20} className="text-white" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-800 group-hover:text-green-700 transition-colors">{tank.name}</p>
                            {tank.tank_number && (
                              <span className="text-xs font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">#{tank.tank_number}</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-3 mt-0.5">
                            {tank.size_gallons != null && (
                              <span className="text-xs text-slate-400">{tank.size_gallons.toLocaleString()} gal</span>
                            )}
                            <span className={`text-xs font-medium ${tank.is_painted ? 'text-green-600' : 'text-slate-400'}`}>
                              {tank.is_painted ? 'Painted' : 'Not painted'}
                            </span>
                            {tank.last_valve_check && (
                              <span className="text-xs text-slate-400">
                                Valve: {new Date(tank.last_valve_check).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'inventory' ? (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-700">Parts Inventory</h2>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowAddPart(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      <Plus size={12} /> New Part
                    </button>
                    <button
                      onClick={() => setShowAddInventory(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Plus size={12} /> Add to Inventory
                    </button>
                  </div>
                </div>

                {lowStockItems.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-500 flex-shrink-0" />
                    <p className="text-sm text-amber-700 font-medium">
                      {lowStockItems.length} item{lowStockItems.length > 1 ? 's' : ''} at or below reorder point
                    </p>
                  </div>
                )}

                {inventory.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                    <Boxes size={32} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No inventory tracked</p>
                    <p className="text-sm text-slate-400 mt-1">Start tracking parts available at this location</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50">
                          <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Part</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">On Hand</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Reorder At</th>
                          <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                          <th className="px-4 py-3" />
                        </tr>
                      </thead>
                      <tbody>
                        {inventory.map((item) => {
                          const isLow = item.quantity_available <= item.reorder_point;
                          return (
                            <tr key={item.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                              <td className="px-4 py-3">
                                <p className="font-medium text-slate-800">{item.part?.name}</p>
                                {item.part?.part_number && <p className="text-xs text-slate-400">#{item.part.part_number}</p>}
                              </td>
                              <td className="px-4 py-3 text-center">
                                {editingQty === item.id ? (
                                  <div className="flex items-center justify-center gap-1">
                                    <input
                                      type="number"
                                      min={0}
                                      value={editQtyValue}
                                      onChange={(e) => setEditQtyValue(parseInt(e.target.value) || 0)}
                                      className="w-16 border border-blue-300 rounded px-1.5 py-0.5 text-sm text-center focus:outline-none focus:ring-1 focus:ring-blue-500"
                                      autoFocus
                                    />
                                    <button onClick={() => handleUpdateQty(item)} className="text-xs text-blue-600 font-medium hover:text-blue-700">Save</button>
                                    <button onClick={() => setEditingQty(null)} className="text-xs text-slate-400 hover:text-slate-600">x</button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => { setEditingQty(item.id); setEditQtyValue(item.quantity_available); }}
                                    className="flex items-center justify-center gap-1 mx-auto group/qty"
                                  >
                                    <span className={`font-bold text-base ${isLow ? 'text-amber-600' : 'text-slate-700'}`}>
                                      {item.quantity_available}
                                    </span>
                                    <span className="text-xs text-slate-400">{item.part?.unit}</span>
                                    <Pencil size={11} className="text-slate-300 group-hover/qty:text-slate-500 transition-colors ml-0.5" />
                                  </button>
                                )}
                              </td>
                              <td className="px-4 py-3 text-center text-slate-500">{item.reorder_point} {item.part?.unit}</td>
                              <td className="px-4 py-3 text-center">
                                {isLow ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                                    <AlertTriangle size={10} /> Low
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium bg-green-100 text-green-700 px-2 py-0.5 rounded-full">OK</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button onClick={() => handleDeleteInventory(item.id)} className="text-slate-300 hover:text-red-400 transition-colors">
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              /* Log tab */
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-700">Inventory Activity Log</h2>
                  <button onClick={loadLogs} className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
                    Refresh
                  </button>
                </div>

                {logsLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : logs.length === 0 ? (
                  <div className="text-center py-16 bg-white rounded-xl border border-slate-100">
                    <ClipboardList size={32} className="text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No inventory changes recorded yet</p>
                    <p className="text-sm text-slate-400 mt-1">Changes will appear here when inventory quantities are updated</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Object.entries(groupedLogs).map(([date, entries]) => (
                      <div key={date}>
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2 px-1">{date}</p>
                        <div className="bg-white rounded-xl border border-slate-100 overflow-hidden divide-y divide-slate-50">
                          {entries.map((log) => {
                            const isAdd = log.change_amount > 0;
                            const isNeutral = log.change_amount === 0;
                            return (
                              <div key={log.id} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50 transition-colors">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                  isNeutral ? 'bg-slate-100' : isAdd ? 'bg-green-100' : 'bg-red-100'
                                }`}>
                                  {isNeutral
                                    ? <Minus size={14} className="text-slate-400" />
                                    : isAdd
                                      ? <TrendingUp size={14} className="text-green-600" />
                                      : <TrendingDown size={14} className="text-red-500" />
                                  }
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-slate-800 truncate">{log.part?.name ?? 'Unknown part'}</p>
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    {log.old_quantity} {log.part?.unit} &rarr; {log.new_quantity} {log.part?.unit}
                                  </p>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <p className={`text-sm font-bold ${
                                    isNeutral ? 'text-slate-500' : isAdd ? 'text-green-600' : 'text-red-500'
                                  }`}>
                                    {isAdd ? '+' : ''}{log.change_amount}
                                  </p>
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    {new Date(log.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {showEquipmentModal && (
        <EquipmentModal
          locationId={location.id}
          equipment={editingEquipment}
          onClose={() => { setShowEquipmentModal(false); setEditingEquipment(null); }}
          onSaved={handleEquipmentSaved}
        />
      )}
      {showAddInventory && (
        <AddInventoryModal
          locationId={location.id}
          parts={allParts}
          onClose={() => setShowAddInventory(false)}
          onAdded={loadData}
        />
      )}
      {showAddPart && (
        <AddPartModal
          onClose={() => setShowAddPart(false)}
          onAdded={(p) => { setAllParts((prev) => [...prev, p]); }}
        />
      )}
      {showAddTruck && (
        <AddTruckModal
          locationId={location.id}
          companyId={location.company_id}
          onClose={() => setShowAddTruck(false)}
          onSaved={(truck) => { setTrucks((prev) => [...prev, truck]); }}
        />
      )}
      {truckQRTarget && (
        <TruckQRModal truck={truckQRTarget} onClose={() => setTruckQRTarget(null)} />
      )}
      {showAddNh3Tank && (
        <AddNh3TankModal
          locationId={location.id}
          companyId={location.company_id}
          tank={null}
          onClose={() => setShowAddNh3Tank(false)}
          onSaved={(tank) => { setNh3Tanks((prev) => [...prev, tank]); setShowAddNh3Tank(false); }}
        />
      )}
    </div>
  );
}
