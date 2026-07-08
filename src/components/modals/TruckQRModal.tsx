import { useState } from 'react';
import { Download, Copy, Check } from 'lucide-react';
import ModalBase from './ModalBase';
import type { PoweredTruck } from '../../lib/types';

const TYPE_LABELS: Record<string, string> = {
  forklift: 'Forklift',
  wheel_loader: 'Wheel Loader',
  skid_steer: 'Skid Steer',
};

interface Props {
  truck: PoweredTruck;
  onClose: () => void;
}

export default function TruckQRModal({ truck, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  const appUrl = `${window.location.origin}/?trk=${encodeURIComponent(truck.qr_code_data)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=png&data=${encodeURIComponent(appUrl)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `${truck.name.replace(/\s+/g, '-')}-QR.png`;
    link.target = '_blank';
    link.click();
  };

  return (
    <ModalBase title="Truck QR Code" onClose={onClose}>
      <div className="flex flex-col items-center gap-5">
        <div className="bg-white rounded-xl border-2 border-slate-100 p-4 shadow-sm">
          <img src={qrUrl} alt="QR Code" className="w-60 h-60" />
        </div>

        <div className="text-center">
          <p className="text-xs font-bold tracking-widest text-amber-600 uppercase mb-1">IronTrack 360</p>
          <p className="font-semibold text-slate-800 text-base">{truck.name}</p>
          <p className="text-sm text-slate-500 mt-0.5">{TYPE_LABELS[truck.truck_type]}</p>
          {truck.make && truck.model && (
            <p className="text-sm text-slate-500">{truck.make} {truck.model}</p>
          )}
          {truck.serial_number && (
            <p className="text-sm text-slate-500">S/N: {truck.serial_number}</p>
          )}
        </div>

        <div className="w-full bg-slate-50 rounded-lg px-3 py-2 flex items-center gap-2 border border-slate-100">
          <code className="flex-1 text-xs text-slate-500 truncate">{appUrl}</code>
          <button onClick={handleCopy} className="text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0">
            {copied ? <Check size={15} className="text-green-500" /> : <Copy size={15} />}
          </button>
        </div>

        <p className="text-xs text-slate-400 text-center">
          Scan to open this truck's daily pre-use inspection sheet directly in the app.
        </p>

        <div className="flex gap-3 w-full">
          <button onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
            Close
          </button>
          <button onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 text-white text-sm font-medium rounded-lg hover:bg-amber-600 transition-colors">
            <Download size={15} /> Download
          </button>
        </div>
      </div>
    </ModalBase>
  );
}
