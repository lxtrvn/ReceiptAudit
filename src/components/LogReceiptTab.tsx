import { useEffect, useState } from 'react';
import {
  Camera,
  FileImage,
  FileText,
  Plus,
  ScanText,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Share,
  RotateCw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  createSampleReceiptFile,
  cropCanvasBottom,
  extractImageTimestamp,
  formatDateTimeLocal,
  preprocessReceiptImage,
} from '../lib/imageProcessing';
import {
  DEFAULT_OCR_TUNING,
  runReceiptOcr,
  type OcrPageSegMode,
  type OcrTuningOptions,
} from '../lib/ocrParser';
import type {
  CaptureType,
  ExposeCardPayload,
  OcrProgress,
  ReceiptLineItem,
  ReceiptSubmission,
} from '../types';
import { PrivacyCropCanvas } from './PrivacyCropCanvas';

interface Props {
  onSubmitReceipt: (submission: ReceiptSubmission) => Promise<{
    saved: ReceiptSubmission;
    queued?: boolean;
    remoteError?: string;
  }>;
  onOpenExposeCard: (payload: ExposeCardPayload) => void;
}

export function LogReceiptTab({ onSubmitReceipt, onOpenExposeCard }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preprocessMode, setPreprocessMode] = useState<'adaptive' | 'grayscale'>('adaptive');
  const [sensitivity, setSensitivity] = useState(0.14);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [deskewDeg, setDeskewDeg] = useState(0);
  const [sharpenText, setSharpenText] = useState(true);
  const [upscaleSmall, setUpscaleSmall] = useState(true);
  const [showTuning, setShowTuning] = useState(false);
  const [ocrTuning, setOcrTuning] = useState<OcrTuningOptions>(DEFAULT_OCR_TUNING);

  const [processedCanvas, setProcessedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [cropRatioY, setCropRatioY] = useState(0.84);
  const [timestampSource, setTimestampSource] = useState<'exif' | 'file' | 'now'>('now');

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [rawOcrText, setRawOcrText] = useState('');
  const [showRawOcr, setShowRawOcr] = useState(false);

  const [captureType, setCaptureType] = useState<CaptureType>('receipt');
  const [storeChain, setStoreChain] = useState('');
  const [cityState, setCityState] = useState('');
  const [purchasedAt, setPurchasedAt] = useState(() => formatDateTimeLocal(new Date()));
  const [items, setItems] = useState<ReceiptLineItem[]>([
    {
      id: crypto.randomUUID(),
      name: '',
      upc: '',
      chargedPrice: 0,
      shelfMismatch: false,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<ReceiptSubmission | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) return;
    let cancelled = false;
    preprocessReceiptImage(selectedFile, {
      maxWidth: 1200,
      mode: preprocessMode,
      sensitivity,
      rotationDeg,
      deskewDeg,
      sharpen: sharpenText,
      upscaleSmall,
    })
      .then((canvas) => {
        if (!cancelled) setProcessedCanvas(canvas);
      })
      .catch((err) => {
        if (!cancelled) {
          setOcrError(err instanceof Error ? err.message : 'Image preprocessing failed');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFile, preprocessMode, sensitivity, rotationDeg, deskewDeg, sharpenText, upscaleSmall]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
    setOcrError(null);
    setOcrConfidence(null);
    setRawOcrText('');
    setLastSubmitted(null);
    setFormMessage(null);
    setCropRatioY(0.84);
    setRotationDeg(0);
    setDeskewDeg(0);

    const ts = await extractImageTimestamp(file);
    setPurchasedAt(ts.isoLocal);
    setTimestampSource(ts.source);
  };

  const handleLoadSample = async () => {
    const sampleFile = await createSampleReceiptFile();
    setCaptureType('receipt');
    setOcrTuning((prev) => ({ ...prev, pageSegMode: 'receipt_block' }));
    await handleFileSelected(sampleFile);
  };

  const handleCaptureTypeChange = (nextType: CaptureType) => {
    setCaptureType(nextType);
    setOcrTuning((prev) => ({
      ...prev,
      pageSegMode: nextType === 'esl' ? 'sparse_esl' : 'receipt_block',
    }));
  };

  const handleRotate90 = () => {
    setRotationDeg((prev) => ((prev + 90) % 360) as 0 | 90 | 180 | 270);
  };

  const handleRunOcr = async () => {
    if (!processedCanvas) return;
    setOcrRunning(true);
    setOcrError(null);
    setOcrConfidence(null);
    setOcrProgress({ status: 'Preparing cropped image…', progress: 0 });

    try {
      const cropped = cropCanvasBottom(processedCanvas, cropRatioY);
      const parsed = await runReceiptOcr(cropped, setOcrProgress, ocrTuning);
      setRawOcrText(parsed.rawText);
      setOcrConfidence(parsed.confidence);

      if (parsed.storeChain) setStoreChain(parsed.storeChain);
      if (parsed.cityState) setCityState(parsed.cityState);
      if (parsed.purchasedAt) setPurchasedAt(parsed.purchasedAt);

      if (parsed.items.length > 0) {
        setItems(parsed.items);
      } else {
        setFormMessage(
          'OCR finished, but no standard item-price lines matched automatically. Try adjusting Contrast, Tilt, or Segmentation Mode under OCR Fine-Tuning, or add rows manually.'
        );
      }
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'OCR processing failed');
    } finally {
      setOcrRunning(false);
      setOcrProgress(null);
    }
  };

  const updateItem = (id: string, patch: Partial<ReceiptLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: '',
        upc: '',
        chargedPrice: 0,
        shelfMismatch: captureType === 'esl',
      },
    ]);
  };

  const removeRow = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMessage(null);

    const validItems = items
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        upc: it.upc?.trim() || undefined,
        chargedPrice: Number(it.chargedPrice) || 0,
        shelfPrice:
          it.shelfMismatch && it.shelfPrice !== undefined && !Number.isNaN(Number(it.shelfPrice))
            ? Number(it.shelfPrice)
            : undefined,
      }))
      .filter((it) => it.name.length > 0 && it.chargedPrice > 0);

    if (!storeChain.trim()) {
      setFormMessage('Enter a Store Chain Name before submitting.');
      return;
    }
    if (validItems.length === 0) {
      setFormMessage('Enter at least one line item with a description and price greater than $0.00.');
      return;
    }

    setSubmitting(true);
    try {
      const submission: ReceiptSubmission = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        purchasedAt,
        storeChain: storeChain.trim(),
        cityState: cityState.trim() || 'Unspecified',
        captureType,
        items: validItems,
        source: 'local',
      };

      const res = await onSubmitReceipt(submission);
      setLastSubmitted(res.saved);
      setFormMessage(
        res.queued
          ? `Saved locally and queued for sync (${res.remoteError || 'awaiting connection'}).`
          : res.remoteError
            ? `Saved locally (Supabase sync notice: ${res.remoteError})`
            : 'Submission saved to ledger. Select an item below to export a 1080×1350 Expose Card PNG.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const mismatchCount = items.filter((i) => i.shelfMismatch).length;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column: Capture, Canvas Preprocessing & Privacy Crop */}
      <section className="space-y-4 rounded-2xl border border-teal-950/12 bg-white p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-teal-950">
              Capture &amp; Preprocess
            </h2>
            <p className="text-xs text-slate-600">
              All image preprocessing and OCR run locally inside your browser.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-teal-900/15 bg-[#eef5f3] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleCaptureTypeChange('receipt')}
              className={`min-h-[34px] rounded-md px-3 py-1 whitespace-nowrap transition-colors ${
                captureType === 'receipt'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-teal-950'
              }`}
            >
              Receipt
            </button>
            <button
              type="button"
              onClick={() => handleCaptureTypeChange('esl')}
              className={`min-h-[34px] rounded-md px-3 py-1 whitespace-nowrap transition-colors ${
                captureType === 'esl'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-teal-950'
              }`}
            >
              Shelf Tag (ESL)
            </button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-700/40 bg-[#f2f8f6] px-4 py-3 text-sm font-semibold text-teal-950 transition-colors hover:border-teal-700 hover:bg-teal-50">
            <Camera className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            <span className="whitespace-nowrap">Take Photo</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-700/40 bg-[#f2f8f6] px-4 py-3 text-sm font-semibold text-teal-950 transition-colors hover:border-teal-700 hover:bg-teal-50">
            <FileImage className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            <span className="whitespace-nowrap">Upload Image</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-teal-900/15 bg-white px-4 py-2 text-xs font-semibold text-teal-900 transition-colors hover:bg-[#f2f8f6]"
        >
          <FileText className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>Load Synthetic Sample Receipt to Test OCR &amp; Privacy Crop</span>
        </button>

        {processedCanvas && (
          <div className="space-y-4 border-t border-teal-950/10 pt-4">
            <div className="space-y-3 rounded-xl border border-teal-900/10 bg-[#f4f8f7] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreprocessMode('adaptive')}
                    className={`min-h-[36px] rounded-md px-3 py-1 font-semibold whitespace-nowrap ${
                      preprocessMode === 'adaptive'
                        ? 'bg-teal-800 text-white'
                        : 'border border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Thermal Crisp B&amp;W
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreprocessMode('grayscale')}
                    className={`min-h-[36px] rounded-md px-3 py-1 font-semibold whitespace-nowrap ${
                      preprocessMode === 'grayscale'
                        ? 'bg-teal-800 text-white'
                        : 'border border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Grayscale
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRotate90}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 whitespace-nowrap hover:bg-slate-100"
                    title="Rotate image 90 degrees clockwise"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{rotationDeg > 0 ? `${rotationDeg}°` : 'Rotate'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTuning((v) => !v)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800 whitespace-nowrap hover:bg-slate-100"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>OCR Fine-Tuning</span>
                    {showTuning ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {preprocessMode === 'adaptive' && (
                <label className="flex items-center justify-between gap-3 font-medium text-slate-700">
                  <span className="whitespace-nowrap">Adaptive Threshold Contrast</span>
                  <input
                    type="range"
                    min={5}
                    max={28}
                    value={Math.round(sensitivity * 100)}
                    onChange={(e) => setSensitivity(Number(e.target.value) / 100)}
                    className="w-40 accent-teal-700"
                  />
                </label>
              )}

              {showTuning && (
                <div className="space-y-3 border-t border-teal-950/10 pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-700">
                      Deskew Tilt ({deskewDeg > 0 ? `+${deskewDeg}` : deskewDeg}°)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={-6}
                        max={6}
                        step={0.5}
                        value={deskewDeg}
                        onChange={(e) => setDeskewDeg(Number(e.target.value))}
                        aria-label="Fine deskew tilt angle"
                        className="w-32 accent-teal-700"
                      />
                      {deskewDeg !== 0 && (
                        <button
                          type="button"
                          onClick={() => setDeskewDeg(0)}
                          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={sharpenText}
                        onChange={(e) => setSharpenText(e.target.checked)}
                        className="h-4 w-4 accent-teal-700"
                      />
                      <span>Sharpen Dot-Matrix Text</span>
                    </label>

                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={upscaleSmall}
                        onChange={(e) => setUpscaleSmall(e.target.checked)}
                        className="h-4 w-4 accent-teal-700"
                      />
                      <span>Upscale Small Captures</span>
                    </label>

                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={ocrTuning.whitelistEnabled}
                        onChange={(e) =>
                          setOcrTuning((prev) => ({
                            ...prev,
                            whitelistEnabled: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-teal-700"
                      />
                      <span>Receipt ASCII Whitelist</span>
                    </label>

                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={ocrTuning.preserveSpaces}
                        onChange={(e) =>
                          setOcrTuning((prev) => ({
                            ...prev,
                            preserveSpaces: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-teal-700"
                      />
                      <span>Preserve Column Spaces</span>
                    </label>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block font-medium text-slate-700">
                        Page Segmentation Mode
                      </span>
                      <select
                        value={ocrTuning.pageSegMode}
                        onChange={(e) =>
                          setOcrTuning((prev) => ({
                            ...prev,
                            pageSegMode: e.target.value as OcrPageSegMode,
                          }))
                        }
                        className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-900"
                      >
                        <option value="receipt_block">Receipt Block (PSM 6)</option>
                        <option value="receipt_column">Single Column (PSM 4)</option>
                        <option value="sparse_esl">Shelf Tag / Sparse (PSM 11)</option>
                        <option value="auto">Auto Layout (PSM 3)</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-medium text-slate-700">
                        Custom Traineddata URL (Optional)
                      </span>
                      <input
                        type="url"
                        value={ocrTuning.customLangPath ?? ''}
                        onChange={(e) =>
                          setOcrTuning((prev) => ({
                            ...prev,
                            customLangPath: e.target.value,
                          }))
                        }
                        placeholder="https://cdn.example.com/tessdata"
                        className="min-h-[38px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-[11px] text-slate-900"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <PrivacyCropCanvas
              processedCanvas={processedCanvas}
              cropRatioY={cropRatioY}
              onCropRatioChange={setCropRatioY}
            />

            <button
              type="button"
              onClick={handleRunOcr}
              disabled={ocrRunning}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-900 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-teal-950 disabled:opacity-50"
            >
              <ScanText className="h-4 w-4" aria-hidden="true" />
              <span>{ocrRunning ? 'Running In-Browser OCR…' : 'Run OCR on Cropped Image'}</span>
            </button>

            {ocrRunning && ocrProgress && (
              <div className="space-y-1.5 rounded-lg border border-teal-900/15 bg-[#f4f8f7] p-3">
                <div className="flex justify-between text-xs font-semibold text-teal-950">
                  <span className="capitalize">{ocrProgress.status}</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(ocrProgress.progress * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-teal-950/15">
                  <div
                    className="h-full bg-teal-600 transition-all duration-150"
                    style={{ width: `${Math.round(ocrProgress.progress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {ocrError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                {ocrError}
              </div>
            )}

            {rawOcrText && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {ocrConfidence !== null && (
                    <span className="font-mono font-semibold text-teal-900 tabular-nums">
                      OCR confidence {ocrConfidence}% · {items.length} item{items.length === 1 ? '' : 's'} detected
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowRawOcr((v) => !v)}
                    className="font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
                  >
                    {showRawOcr ? 'Hide Raw OCR Text' : 'Inspect Raw OCR Text'}
                  </button>
                </div>
                {showRawOcr && (
                  <pre className="max-h-48 overflow-auto rounded-lg border border-teal-950/15 bg-[#0b1b18] p-3 font-mono text-xs text-teal-50">
                    {rawOcrText}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Right Column: Editable Receipt Table, Submission & Expose Card */}
      <div className="space-y-4 lg:col-span-7">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-teal-950/12 bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-teal-950">
              Verify Store &amp; Line Items
            </h2>
            {mismatchCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {mismatchCount} Shelf Mismatch{mismatchCount > 1 ? 'es' : ''} Flagged
                </span>
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Store Chain *
              </span>
              <input
                type="text"
                required
                value={storeChain}
                onChange={(e) => setStoreChain(e.target.value)}
                placeholder="e.g. Kroger, Walmart, Target"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f9fbfa] px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                City, State
              </span>
              <input
                type="text"
                value={cityState}
                onChange={(e) => setCityState(e.target.value)}
                placeholder="e.g. Denver, CO"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f9fbfa] px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Date &amp; Time</span>
                <span className="font-mono text-[11px] font-normal text-slate-500">
                  {timestampSource}
                </span>
              </span>
              <input
                type="datetime-local"
                value={purchasedAt}
                onChange={(e) => setPurchasedAt(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f9fbfa] px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-teal-950/10 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-950">
                Line Items ({items.length})
              </span>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-teal-900/20 bg-white px-3.5 py-2 text-xs font-bold text-teal-900 whitespace-nowrap hover:bg-[#f2f8f6]"
              >
                <Plus className="h-3.5 w-3.5 text-teal-700" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const overcharge =
                  item.shelfMismatch && item.shelfPrice !== undefined
                    ? item.chargedPrice - item.shelfPrice
                    : 0;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      item.shelfMismatch
                        ? 'border-rose-300 bg-rose-50/55'
                        : 'border-teal-950/10 bg-[#f6f9f8]'
                    }`}
                  >
                    <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-xs font-medium text-slate-600">
                          Item #{idx + 1} Description *
                        </label>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(item.id, { name: e.target.value })}
                          placeholder="e.g. ORGANIC MILK 1 GAL"
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-slate-600">
                          UPC Barcode (Opt.)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.upc ?? ''}
                          onChange={(e) => updateItem(item.id, { upc: e.target.value })}
                          placeholder="001111041660"
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:col-span-4 sm:flex sm:items-end">
                        <div className="flex-1">
                          <label className="block text-xs font-medium text-slate-600">
                            Charged ($) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.chargedPrice || ''}
                            onChange={(e) =>
                              updateItem(item.id, {
                                chargedPrice: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="0.00"
                            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => removeRow(item.id)}
                          disabled={items.length <= 1}
                          title="Delete row"
                          aria-label={`Delete item row ${idx + 1}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-slate-600 hover:border-rose-400 hover:text-rose-700 disabled:opacity-35"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-3">
                      <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-bold text-slate-900">
                        <input
                          type="checkbox"
                          checked={item.shelfMismatch}
                          onChange={(e) =>
                            updateItem(item.id, {
                              shelfMismatch: e.target.checked,
                              shelfPrice: e.target.checked ? item.shelfPrice ?? 0 : undefined,
                            })
                          }
                          className="h-4 w-4 accent-rose-600"
                        />
                        <span>Shelf Tag Mismatch?</span>
                      </label>

                      {item.shelfMismatch && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-2 text-xs font-semibold text-rose-900">
                            <span>Shelf Tag Price ($)</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.shelfPrice ?? ''}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  shelfPrice: Number.parseFloat(e.target.value) || 0,
                                })
                              }
                              placeholder="0.00"
                              className="min-h-[40px] w-24 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-rose-700 focus:outline-none"
                            />
                          </label>

                          {item.shelfPrice !== undefined && item.shelfPrice > 0 && (
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                overcharge > 0 ? 'text-rose-700' : 'text-teal-700'
                              }`}
                            >
                              {overcharge > 0 ? '+' : ''}${overcharge.toFixed(2)} diff
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {formMessage && (
            <p className="rounded-lg border border-teal-200 bg-[#f2f8f6] px-3.5 py-2.5 text-xs font-semibold text-teal-950">
              {formMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Submitting…' : 'Submit to PriceWatch Ledger'}</span>
          </button>
        </form>

        {lastSubmitted && (
          <section className="rounded-2xl border border-amber-300 bg-amber-50/85 p-5">
            <h3 className="text-sm font-bold text-slate-950">
              Generate Shareable Expose Card PNG (1080×1350)
            </h3>
            <p className="mt-1 text-xs text-slate-700">
              Select any item from your logged receipt to generate and download a high-contrast PNG summary card:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {lastSubmitted.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenExposeCard({ submission: lastSubmitted, item })}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                    item.shelfMismatch
                      ? 'border-rose-700 bg-rose-600 text-white hover:bg-rose-700'
                      : 'border-teal-900/20 bg-white text-teal-950 hover:bg-teal-50'
                  }`}
                >
                  <Share className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[200px] truncate">{item.name}</span>
                  <span className="font-mono tabular-nums">${item.chargedPrice.toFixed(2)}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
