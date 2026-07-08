import { useRef } from 'react';
import { Camera, X, Image as ImageIcon } from 'lucide-react';

interface Props {
  previewUrl: string | null;
  onChange: (file: File | null) => void;
  label?: string;
}

export default function ImageUpload({ previewUrl, onChange, label = 'Photo' }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    onChange(file);
    // reset so the same file can be re-selected after removal
    e.target.value = '';
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
      />
      {previewUrl ? (
        <div className="relative w-full h-44 rounded-xl overflow-hidden border border-slate-200 group">
          <img
            src={previewUrl}
            alt="Preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/90 text-slate-700 text-xs font-semibold rounded-lg shadow hover:bg-white transition-colors"
            >
              <Camera size={13} /> Change
            </button>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            className="absolute top-2 right-2 w-6 h-6 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center transition-colors"
            title="Remove photo"
          >
            <X size={12} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full h-32 rounded-xl border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex flex-col items-center justify-center gap-2 group"
        >
          <div className="w-9 h-9 rounded-full bg-slate-100 group-hover:bg-blue-100 flex items-center justify-center transition-colors">
            <ImageIcon size={17} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-500 group-hover:text-blue-600 transition-colors">Add Photo</p>
            <p className="text-xs text-slate-400 mt-0.5">JPG, PNG, WebP up to 5 MB</p>
          </div>
        </button>
      )}
    </div>
  );
}
