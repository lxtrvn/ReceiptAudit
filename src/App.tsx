import { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  clearLocalSubmissions,
  fetchSubmissions,
  loadLastSyncedAt,
  loadPendingOutboxIds,
  loadSupabaseConfig,
  resetDemoData,
  saveSubmission,
  saveSupabaseConfig,
} from './lib/storage';
import { exportSubmissionsAsCsv } from './lib/exportData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type { ExposeCardPayload, ReceiptSubmission, SupabaseConfig } from './types';
import { SupabaseConfigBar } from './components/SupabaseConfigBar';
import { LogReceiptTab } from './components/LogReceiptTab';
import { PriceFeedTab } from './components/PriceFeedTab';
import { ExposeCardModal } from './components/ExposeCardModal';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    loadSupabaseConfig()
  );
  const [submissions, setSubmissions] = useState<ReceiptSubmission[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(() => loadPendingOutboxIds().length);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => loadLastSyncedAt());
  const [syncing, setSyncing] = useState(false);
  const [remoteError, setRemoteError] = useState<string | undefined>();
  const [exposePayload, setExposePayload] = useState<ExposeCardPayload | null>(null);

  const isOnline = useOnlineStatus();
  const prevOnlineRef = useRef(isOnline);

  const refreshFeed = useCallback(async (cfg: SupabaseConfig) => {
    setSyncing(true);
    try {
      const res = await fetchSubmissions(cfg);
      setSubmissions(res.submissions);
      setPendingCount(res.pendingCount);
      setLastSyncedAt(res.lastSyncedAt);
      setRemoteError(res.remoteError);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void refreshFeed(supabaseConfig);
  }, [supabaseConfig, refreshFeed]);

  // Automatically flush outbox and refresh when network connectivity returns
  useEffect(() => {
    const becameOnline = !prevOnlineRef.current && isOnline;
    prevOnlineRef.current = isOnline;
    if (becameOnline && supabaseConfig.enabled) {
      void refreshFeed(supabaseConfig);
    }
  }, [isOnline, supabaseConfig, refreshFeed]);

  const handleConfigChange = (next: SupabaseConfig) => {
    saveSupabaseConfig(next);
    setSupabaseConfig(next);
  };

  const handleSubmitReceipt = async (submission: ReceiptSubmission) => {
    const res = await saveSubmission(submission, supabaseConfig);
    setRemoteError(res.remoteError);
    setPendingCount(res.pendingCount);
    setLastSyncedAt(loadLastSyncedAt());
    setSubmissions((prev) => [res.saved, ...prev]);
    return res;
  };

  const handleResetDemo = () => {
    const seeded = resetDemoData();
    setSubmissions(seeded);
    setPendingCount(0);
  };

  const handleClearLocal = () => {
    clearLocalSubmissions();
    setSubmissions([]);
    setPendingCount(0);
  };

  return (
    <div className="min-h-screen bg-[#f4f7f6] text-[#0f2420] selection:bg-teal-100 selection:text-teal-950">
      {/* Top Optional Supabase Configuration & PWA Install Utility Bar */}
      <SupabaseConfigBar
        config={supabaseConfig}
        onChange={handleConfigChange}
        pendingCount={pendingCount}
        syncing={syncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={() => void refreshFeed(supabaseConfig)}
        remoteError={remoteError}
      />

      {/* Compact Sticky Top Bar — Single-Page Anchor Navigation */}
      <header className="sticky top-0 z-30 border-b border-teal-950/10 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-2.5">
          <a
            href="#capture"
            className="text-lg font-extrabold tracking-tight text-teal-950 whitespace-nowrap shrink-0"
          >
            PriceWatch
          </a>

          <nav
            className="flex items-center gap-5 text-xs font-semibold text-slate-600 sm:text-sm"
            aria-label="Page sections"
          >
            <a
              href="#capture"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-teal-800 hover:underline underline-offset-4"
            >
              Log Receipt
            </a>
            <a
              href="#ledger"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-teal-800 hover:underline underline-offset-4"
            >
              Price Feed ({submissions.length})
            </a>
          </nav>

          <button
            type="button"
            onClick={() => exportSubmissionsAsCsv(submissions)}
            disabled={submissions.length === 0}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap transition-colors hover:bg-teal-800 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* Single-Page Continuous Flow */}
      <main className="mx-auto max-w-6xl space-y-12 px-4 py-6 sm:py-8">
        {/* Section 1: Receipt / Shelf-Tag Capture, Privacy Crop, OCR & Verification */}
        <section id="capture" className="scroll-mt-20 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-wide text-teal-700">
                01 · Receipt &amp; Shelf-Tag Capture
              </p>
              <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-teal-950 sm:text-2xl">
                Log Grocery Receipt or Digital Shelf Tag
              </h1>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Preprocess thermal receipts locally, redact payment details, run in-browser OCR, and flag shelf-tag mismatches.
              </p>
            </div>
          </div>

          <LogReceiptTab
            onSubmitReceipt={handleSubmitReceipt}
            onOpenExposeCard={setExposePayload}
          />
        </section>

        <hr className="border-teal-950/10" />

        {/* Section 2: Public Price Feed, Price-History Chart & Dataset Export */}
        <section id="ledger" className="scroll-mt-20 space-y-4">
          <div>
            <p className="text-xs font-bold tracking-wide text-teal-700">
              02 · Crowdsourced Transparency Ledger
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-teal-950 sm:text-2xl">
              Public Price Feed &amp; Surge Tracker
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Search submitted grocery prices, track item surges across stores, and generate shareable 1080×1350 PNG Expose Cards.
            </p>
          </div>

          <PriceFeedTab
            submissions={submissions}
            onOpenExposeCard={setExposePayload}
            onResetDemo={handleResetDemo}
            onClearLocal={handleClearLocal}
          />
        </section>
      </main>

      {/* Shareable 1080x1350 Expose Card Modal */}
      {exposePayload && (
        <ExposeCardModal
          payload={exposePayload}
          onClose={() => setExposePayload(null)}
        />
      )}

      {/* Offline Status & Queued Outbox Indicator */}
      <OfflineIndicator pendingCount={pendingCount} />
    </div>
  );
}
