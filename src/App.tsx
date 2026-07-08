import { useState, useEffect } from 'react';
import { Wrench, MapPin, Settings, QrCode, Search, Building2, Boxes } from 'lucide-react';
import { supabase } from './lib/supabase';
import { useAuth, useFeatures } from './lib/auth';
import HardhatIcon from './components/HardhatIcon';
import type { Equipment, Location, Nh3Tank, PoweredTruck, View } from './lib/types';
import Dashboard from './pages/Dashboard';
import LocationPage from './pages/LocationPage';
import EquipmentDetail from './pages/EquipmentDetail';
import SettingsPage from './pages/SettingsPage';
import AdminPanel from './pages/AdminPanel';
import TruckDetail from './pages/TruckDetail';
import MasterInventoryPage from './pages/MasterInventoryPage';
import Nh3TankDetail from './pages/Nh3TankDetail';

type AppView = View | 'settings' | 'admin' | 'master-inventory';

export default function App() {
  const { isAdmin } = useAuth();
  const features = useFeatures();
  const [view, setView] = useState<AppView>('dashboard');
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [selectedTruck, setSelectedTruck] = useState<PoweredTruck | null>(null);
  const [selectedNh3Tank, setSelectedNh3Tank] = useState<Nh3Tank | null>(null);
  const [qrSearch, setQrSearch] = useState('');
  const [qrError, setQrError] = useState('');
  const [showQrLookup, setShowQrLookup] = useState(false);

  const handleSelectLocation = (location: Location) => {
    setSelectedLocation(location);
    setView('location');
  };

  const handleSelectEquipment = (equipment: Equipment) => {
    setSelectedEquipment(equipment);
    setView('equipment');
  };

  const handleSelectTruck = (truck: PoweredTruck) => {
    setSelectedTruck(truck);
    setView('truck');
  };

  const handleSelectNh3Tank = (tank: Nh3Tank) => {
    setSelectedNh3Tank(tank);
    setView('nh3_tank');
  };

  const handleBackToLocation = () => {
    setSelectedEquipment(null);
    setSelectedTruck(null);
    setSelectedNh3Tank(null);
    setView('location');
  };

  const handleBackToDashboard = () => {
    setSelectedLocation(null);
    setSelectedEquipment(null);
    setSelectedTruck(null);
    setSelectedNh3Tank(null);
    setView('dashboard');
  };

  const handleEquipmentUpdated = (equipment: Equipment) => {
    setSelectedEquipment(equipment);
  };

  // Extract raw qr_code_data from either a pasted URL (?eq= / ?trk=) or a raw ID string
  const parseQrInput = (raw: string): { type: 'eq' | 'trk'; code: string } | null => {
    const trimmed = raw.trim();
    try {
      const url = new URL(trimmed);
      const eq = url.searchParams.get('eq');
      const trk = url.searchParams.get('trk');
      if (eq) return { type: 'eq', code: eq };
      if (trk) return { type: 'trk', code: trk };
    } catch {
      // not a URL — treat as raw code
    }
    if (trimmed.startsWith('EQ-')) return { type: 'eq', code: trimmed };
    if (trimmed.startsWith('TRK-')) return { type: 'trk', code: trimmed };
    return null;
  };

  const lookupByCode = async (type: 'eq' | 'trk', code: string): Promise<boolean> => {
    if (type === 'eq') {
      const { data } = await supabase.from('equipment').select('*').eq('qr_code_data', code).maybeSingle();
      if (data) { setSelectedEquipment(data as Equipment); setView('equipment'); return true; }
    } else {
      const { data } = await supabase.from('powered_trucks').select('*').eq('qr_code_data', code).maybeSingle();
      if (data) { setSelectedTruck(data as PoweredTruck); setView('truck'); return true; }
    }
    return false;
  };

  // Handle deep-link QR params on first load (?eq= or ?trk=)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eq = params.get('eq');
    const trk = params.get('trk');
    if (!eq && !trk) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (eq) lookupByCode('eq', eq);
    else if (trk) lookupByCode('trk', trk);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrSearch.trim()) return;
    setQrError('');
    const parsed = parseQrInput(qrSearch);
    if (!parsed) {
      setQrError('Unrecognized format. Scan a QR code or paste the full URL.');
      return;
    }
    try {
      const found = await lookupByCode(parsed.type, parsed.code);
      if (found) {
        setShowQrLookup(false);
        setQrSearch('');
      } else {
        setQrError('No matching equipment or truck found.');
      }
    } catch {
      setQrError('Lookup failed. Try again.');
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
      <aside className="w-60 bg-slate-900 flex flex-col flex-shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg">
              <HardhatIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-white text-sm leading-tight">IronTrack PM</p>
              <p className="text-xs text-slate-400">Maintenance System</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <button
            onClick={handleBackToDashboard}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              view === 'dashboard'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <MapPin size={16} />
            Locations
          </button>

          {isAdmin && (
            <button
              onClick={() => setView('admin')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                view === 'admin'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Building2 size={16} />
              Admin Setup
            </button>
          )}

          {features.inventory && (
            <button
              onClick={() => setView('master-inventory')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                view === 'master-inventory'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Boxes size={16} />
              Master Inventory
            </button>
          )}

          {selectedLocation && (
            <button
              onClick={() => { setSelectedEquipment(null); setView('location'); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                view === 'location'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Wrench size={16} />
              <span className="truncate">{selectedLocation.name}</span>
            </button>
          )}

          {selectedEquipment && (
            <div className="pl-4">
              <button
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium bg-slate-800 text-blue-300 cursor-default"
              >
                <Settings size={14} />
                <span className="truncate">{selectedEquipment.name}</span>
              </button>
            </div>
          )}

          {selectedTruck && (
            <div className="pl-4">
              <button
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium bg-slate-800 text-amber-300 cursor-default"
              >
                <Settings size={14} />
                <span className="truncate">{selectedTruck.name}</span>
              </button>
            </div>
          )}

          {selectedNh3Tank && (
            <div className="pl-4">
              <button
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium bg-slate-800 text-green-300 cursor-default"
              >
                <Settings size={14} />
                <span className="truncate">{selectedNh3Tank.name}</span>
              </button>
            </div>
          )}
        </nav>

        <div className="px-3 pb-5 space-y-2">
          <button
            onClick={() => setView('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              view === 'settings' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Settings size={16} />
            Settings
          </button>
          {features.qrCodes && (
            <button
              onClick={() => { setShowQrLookup(!showQrLookup); setQrError(''); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                showQrLookup ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <QrCode size={16} />
              QR Lookup
            </button>
          )}
          {features.qrCodes && showQrLookup && (
            <form onSubmit={handleQrLookup} className="px-1 space-y-1.5">
              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  className="w-full pl-7 pr-2 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  placeholder="Paste QR code data..."
                  value={qrSearch}
                  onChange={(e) => setQrSearch(e.target.value)}
                  autoFocus
                />
              </div>
              <button type="submit" className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors">
                Look Up
              </button>
              {qrError && <p className="text-xs text-red-400">{qrError}</p>}
            </form>
          )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        {view === 'dashboard' && (
          <Dashboard onSelectLocation={handleSelectLocation} />
        )}
        {view === 'location' && selectedLocation && (
          <LocationPage
            location={selectedLocation}
            onBack={handleBackToDashboard}
            onSelectEquipment={handleSelectEquipment}
            onSelectTruck={handleSelectTruck}
            onSelectNh3Tank={handleSelectNh3Tank}
          />
        )}
        {view === 'equipment' && selectedEquipment && (
          <EquipmentDetail
            equipment={selectedEquipment}
            onBack={handleBackToLocation}
            onEquipmentUpdated={handleEquipmentUpdated}
          />
        )}
        {view === 'truck' && selectedTruck && (
          <TruckDetail
            truck={selectedTruck}
            onBack={handleBackToLocation}
            onTruckUpdated={(t) => setSelectedTruck(t)}
            onTruckDeleted={handleBackToLocation}
          />
        )}
        {view === 'nh3_tank' && selectedNh3Tank && (
          <Nh3TankDetail
            tank={selectedNh3Tank}
            onBack={handleBackToLocation}
            onTankUpdated={(t) => setSelectedNh3Tank(t)}
            onTankDeleted={handleBackToLocation}
          />
        )}
        {view === 'settings' && (
          <SettingsPage onBack={handleBackToDashboard} />
        )}
        {view === 'admin' && (
          <AdminPanel />
        )}
        {view === 'master-inventory' && (
          <MasterInventoryPage />
        )}
      </main>
    </div>
  );
}
