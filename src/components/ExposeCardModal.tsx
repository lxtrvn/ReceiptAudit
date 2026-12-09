import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { renderExposeCardCanvas } from '../lib/exposeCard';
import type { ExposeCardPayload } from '../types';

interface Props {
  payload: ExposeCardPayload;
  onClose: () => void;
}

export function ExposeCardModal({ payload, onClose }: Props) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    const full = renderExposeCardCanvas(payload);
    fullCanvasRef.current = full;

    const preview = previewCanvasRef.current;
    if (preview) {
      preview.width = full.width;
      preview.height = full.height;
      const ctx = preview.getContext('2d');
      ctx?.drawImage(full, 0, 0);
    }

    setCanShareFiles(
      typeof navigator.share === 'function' && typeof navigator.canShare === 'function'
    );
  }, [payload]);

  const handleDownload = () => {
    const full = fullCanvasRef.current;
    if (!full) return;
    full.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeStore = (payload.submission.storeChain || 'store')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `pricewatch-expose-${safeStore}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  const handleNativeShare = async () => {
    const full = fullCanvasRef.current;
    if (!full) return;
    full.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'pricewatch-expose-card.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${payload.submission.storeChain} Price Report`,
            text: `${payload.item.name} charged $${payload.item.chargedPrice.toFixed(2)}`,
            files: [file],
          });
        }
      } catch {
        // User cancelled share sheet
      }
    }, 'image/png');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expose-card-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-teal-900/30 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-teal-950/10 px-5 py-3.5">
          <div className="min-w-0 pr-3">
            <h3 id="expose-card-title" className="text-sm font-bold text-teal-950">
              Shareable Expose Card (1080×1350 PNG)
            </h3>
            <p className="truncate text-xs text-slate-600">{payload.item.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-teal-50 hover:text-teal-950"
            aria-label="Close Expose Card preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#071311] p-4">
          <canvas
            ref={previewCanvasRef}
            className="mx-auto w-full max-w-[340px] rounded-lg shadow-lg"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-teal-950/10 bg-[#f4f8f7] px-5 py-3.5">
          {canShareFiles && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-teal-900/20 bg-white px-4 py-2 text-xs font-bold text-teal-950 whitespace-nowrap hover:bg-teal-50"
            >
              <Share2 className="h-4 w-4 text-teal-700" />
              <span>Share</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-xs font-bold text-white whitespace-nowrap hover:bg-teal-800 sm:flex-initial"
          >
            <Download className="h-4 w-4" />
            <span>Download Card PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
