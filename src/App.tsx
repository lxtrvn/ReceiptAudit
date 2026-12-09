import { useCallback, useEffect, useState } from 'react';
import { Receipt, BarChart3 } from 'lucide-react';
import {
  clearLocalSubmissions,
  fetchSubmissions,
  loadSupabaseConfig,
  resetDemoData,
  saveSubmission,
  saveSupabaseConfig,
} from './lib/storage';
import type { ExposeCardPayload, ReceiptSubmission, SupabaseConfig } from './types';
import { SupabaseConfigBar } from './components/SupabaseConfigBar';
import { LogReceiptTab } from './components/LogReceiptTab';
import { PriceFeedTab } from './components/PriceFeedTab';
import { ExposeCardModal } from './components/ExposeCardModal';

type ActiveTab = 'log' | 'feed';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('log');
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    loadSupabaseConfig()
  );
  const [submissions, setSubmissions] = useState<ReceiptSubmission[]>([]);
  const [remoteError, setRemoteError] = useState<string | undefined>();
  const [exposePayload, setExposePayload] = useState<ExposeCardPayload | null>(null);

  const refreshFeed = useCallback(async (cfg: SupabaseConfig) => {
    const res = await fetchSubmissions(cfg);
    setSubmissions(res.submissions);
    setRemoteError(res.remoteError);
  }, []);

  useEffect(() => {
    void refreshFeed(supabaseConfig);
  }, [supabaseConfig, refreshFeed]);

  const handleConfigChange = (next: SupabaseConfig) => {
    saveSupabaseConfig(next);
    setSupabaseConfig(next);
  };

  const handleSubmitReceipt = async (submission: ReceiptSubmission) => {
    const res = await saveSubmission(submission, supabaseConfig);
    setRemoteError(res.remoteError);
    setSubmissions((prev) => [res.saved, ...prev]);
    return res;
  };

  const handleResetDemo = () => {
    const seeded = resetDemoData();
    setSubmissions(seeded);
  };

  const handleClearLocal = () => {
    clearLocalSubmissions();
    setSubmissions([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      {/* Top Optional Supabase Configuration Panel */}
      <SupabaseConfigBar
        config={supabaseConfig}
        onChange={handleConfigChange}
        remoteError={remoteError}
      />

      {/* Compact Sticky Navigation Header (stays well below 15% mobile viewport height) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-2.5">
          <span className="text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            PriceWatch
          </span>

          <nav
            className="flex items-center gap-1 rounded-xl bg-slate-100 p-1"
            aria-label="Primary sections"
          >
            <button
              type="button"
              onClick={() => setActiveTab('log')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'log'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log Receipt / Shelf Tag</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'feed'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Public Price Feed ({submissions.length})</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {activeTab === 'log' ? (
          <LogReceiptTab
            onSubmitReceipt={handleSubmitReceipt}
            onOpenExposeCard={setExposePayload}
          />
        ) : (
          <PriceFeedTab
            submissions={submissions}
            onOpenExposeCard={setExposePayload}
            onResetDemo={handleResetDemo}
            onClearLocal={handleClearLocal}
          />
        )}
      </main>

      {/* Shareable 1080x1350 Expose Card Modal */}
      {exposePayload && (
        <ExposeCardModal
          payload={exposePayload}
          onClose={() => setExposePayload(null)}
        />
      )}
    </div>
  );
}
