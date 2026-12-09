import { useState } from 'react';
import { Database, ChevronDown, ChevronUp, Copy, PlugZap } from 'lucide-react';
import { testSupabaseConnection } from '../lib/storage';
import type { SupabaseConfig } from '../types';

interface Props {
  config: SupabaseConfig;
  onChange: (next: SupabaseConfig) => void;
  remoteError?: string;
}

const SUPABASE_SQL = `create table if not exists receipt_submissions (
  id text primary key,
  created_at timestamptz not null default now(),
  purchased_at text not null,
  store_chain text not null,
  city_state text not null,
  capture_type text not null,
  items jsonb not null,
  notes text
);
alter table receipt_submissions enable row level security;
create policy "Public read" on receipt_submissions for select using (true);
create policy "Public insert" on receipt_submissions for insert with check (true);`;

export function SupabaseConfigBar({ config, onChange, remoteError }: Props) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(config.anonKey);
  const [copiedSql, setCopiedSql] = useState(false);
  const [testState, setTestState] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const handleSave = (enabled: boolean) => {
    setTestState(null);
    onChange({
      url: url.trim(),
      anonKey: anonKey.trim(),
      enabled: enabled && Boolean(url.trim() && anonKey.trim()),
    });
    setOpen(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestState(null);
    const res = await testSupabaseConnection(url, anonKey);
    setTestState(res);
    setTesting(false);
  };

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(SUPABASE_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="border-b border-teal-950/10 bg-[#eef5f3]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-700">
          <Database className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <span className="truncate font-medium">
            {config.enabled ? 'Storage: Supabase Remote Sync' : 'Storage: Browser localStorage (Offline Ready)'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-teal-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-teal-950 whitespace-nowrap transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <span>{open ? 'Close Sync Settings' : 'Supabase Sync'}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {remoteError && (
        <div className="mx-auto max-w-6xl px-4 pb-2">
          <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            Remote sync fallback active (saved locally): {remoteError}
          </p>
        </div>
      )}

      {open && (
        <div className="border-t border-teal-950/10 bg-white px-4 py-4">
          <div className="mx-auto max-w-6xl space-y-3">
            <p className="text-xs leading-relaxed text-slate-600">
              Runs locally in <code className="font-mono font-semibold text-teal-900">localStorage</code> by default with zero backend required.
              To sync crowdsourced reports to your own Supabase database, paste your Project URL and public Anon Key below.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-800">
                  Supabase Project URL
                </span>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-project.supabase.co"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f8fbfa] px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-800">
                  Supabase Anon Key
                </span>
                <input
                  type="password"
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="eyJhbGciOi..."
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f8fbfa] px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            {testState && (
              <p
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  testState.ok
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-rose-300 bg-rose-50 text-rose-900'
                }`}
              >
                {testState.message}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={!url.trim() || !anonKey.trim()}
                  className="min-h-[44px] rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-teal-800 disabled:opacity-40"
                >
                  Save &amp; Enable Sync
                </button>
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing || !url.trim() || !anonKey.trim()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 whitespace-nowrap hover:bg-teal-50 disabled:opacity-40"
                >
                  <PlugZap className="h-3.5 w-3.5 text-teal-700" />
                  <span>{testing ? 'Testing…' : 'Test Connection'}</span>
                </button>
                {config.enabled && (
                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap hover:bg-slate-100"
                  >
                    Switch to Local Only
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap hover:bg-teal-50"
              >
                <Copy className="h-3.5 w-3.5 text-teal-700" />
                <span>{copiedSql ? 'Copied SQL Schema' : 'Copy SQL Schema'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
