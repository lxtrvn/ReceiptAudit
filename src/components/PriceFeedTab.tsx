import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  LineChart,
  Search,
  Share,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { exportSubmissionsAsCsv, exportSubmissionsAsJson } from '../lib/exportData';
import type { ExposeCardPayload, ReceiptSubmission } from '../types';
import { PriceHistoryChart, normalizeItemKey } from './PriceHistoryChart';

interface Props {
  submissions: ReceiptSubmission[];
  onOpenExposeCard: (payload: ExposeCardPayload) => void;
  onResetDemo: () => void;
  onClearLocal: () => void;
}

export function PriceFeedTab({
  submissions,
  onOpenExposeCard,
  onResetDemo,
  onClearLocal,
}: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [mismatchOnly, setMismatchOnly] = useState(false);
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'overcharge' | 'price'>('newest');

  const [chartItemKey, setChartItemKey] = useState('');
  const [chartStoreFilter, setChartStoreFilter] = useState('ALL');

  const storeList = useMemo(() => {
    const s = new Set<string>();
    for (const sub of submissions) {
      if (sub.storeChain) s.add(sub.storeChain);
    }
    return Array.from(s).sort();
  }, [submissions]);

  const feedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = submissions.flatMap((sub) =>
      sub.items.map((item) => {
        const overcharge =
          item.shelfMismatch && item.shelfPrice !== undefined
            ? item.chargedPrice - item.shelfPrice
            : 0;
        return { submission: sub, item, overcharge };
      })
    );

    const filtered = rows.filter(({ submission, item }) => {
      if (mismatchOnly && !item.shelfMismatch) return false;
      if (storeFilter !== 'ALL' && submission.storeChain !== storeFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.upc && item.upc.toLowerCase().includes(q)) ||
        submission.storeChain.toLowerCase().includes(q) ||
        submission.cityState.toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'overcharge') return b.overcharge - a.overcharge;
      if (sortBy === 'price') return b.item.chargedPrice - a.item.chargedPrice;
      return (
        new Date(b.submission.purchasedAt).getTime() -
        new Date(a.submission.purchasedAt).getTime()
      );
    });
  }, [submissions, searchQuery, mismatchOnly, storeFilter, sortBy]);

  const findPreviousPrice = (sub: ReceiptSubmission, itemName: string) => {
    const targetKey = normalizeItemKey(itemName);
    const subTime = new Date(sub.purchasedAt).getTime();

    const priors = submissions
      .filter((s) => s.id !== sub.id && new Date(s.purchasedAt).getTime() < subTime)
      .flatMap((s) =>
        s.items
          .filter((i) => normalizeItemKey(i.name) === targetKey)
          .map((i) => ({ price: i.chargedPrice, date: s.purchasedAt }))
      )
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return priors[0];
  };

  return (
    <div className="space-y-6">
      {/* Dataset Header & Export Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-950/12 bg-white p-5">
        <div>
          <h3 className="text-base font-bold text-teal-950">
            Crowdsourced Price Ledger
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {submissions.length} submissions · {feedRows.length} matching line items
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportSubmissionsAsJson(submissions)}
            disabled={submissions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-teal-900/20 bg-white px-4 py-2 text-xs font-bold text-teal-950 whitespace-nowrap hover:bg-[#f2f8f6] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-teal-700" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => exportSubmissionsAsCsv(submissions)}
            disabled={submissions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white whitespace-nowrap hover:bg-teal-800 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </section>

      {/* Main Desktop 2-Column Split: Chart + Feed */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div id="price-history-chart" className="scroll-mt-20 space-y-4 lg:col-span-5">
          <PriceHistoryChart
            submissions={submissions}
            selectedItemKey={chartItemKey}
            selectedStoreFilter={chartStoreFilter}
            onSelectItemKey={setChartItemKey}
            onSelectStoreFilter={setChartStoreFilter}
          />
        </div>

        <div className="space-y-4 lg:col-span-7">
          {/* Search & Filters */}
          <section className="space-y-3 rounded-2xl border border-teal-950/12 bg-white p-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-700"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item name, UPC barcode, store chain, or city…"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f8fbfa] py-2 pl-10 pr-3 text-sm font-medium text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-[#f8fbfa] px-3.5 py-2 text-xs font-semibold text-slate-900">
                <input
                  type="checkbox"
                  checked={mismatchOnly}
                  onChange={(e) => setMismatchOnly(e.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
                <span>Shelf Mismatches Only</span>
              </label>

              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                aria-label="Filter by store chain"
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="ALL">All Chains</option>
                {storeList.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'overcharge' | 'price')}
                aria-label="Sort results"
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="newest">Sort: Newest</option>
                <option value="overcharge">Sort: Largest Overcharge</option>
                <option value="price">Sort: Highest Price</option>
              </select>
            </div>
          </section>

          {/* Feed List */}
          <div className="space-y-3">
            {feedRows.length === 0 ? (
              <div className="rounded-2xl border border-teal-950/12 bg-white p-8 text-center text-sm text-slate-600">
                No matching submissions found. Adjust your search filters or log a new receipt.
              </div>
            ) : (
              feedRows.map(({ submission, item, overcharge }) => {
                const prior = findPreviousPrice(submission, item.name);
                return (
                  <article
                    key={`${submission.id}-${item.id}`}
                    className={`rounded-2xl border bg-white p-4 transition-colors ${
                      item.shelfMismatch
                        ? 'border-rose-300 bg-rose-50/20'
                        : 'border-teal-950/12'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h4 className="text-base font-bold text-teal-950">{item.name}</h4>

                        {/* Unboxed clean metadata line per zero-pill discipline */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <span className="font-semibold text-teal-900">
                            {submission.storeChain}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{submission.cityState}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {new Date(submission.purchasedAt).toLocaleDateString()}
                          </span>
                          {item.upc && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">UPC {item.upc}</span>
                            </>
                          )}
                        </div>

                        {item.shelfMismatch && (
                          <p className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-bold text-rose-700">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Shelf Tag Mismatch</span>
                          </p>
                        )}
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xl font-bold text-teal-950">
                          ${item.chargedPrice.toFixed(2)}
                        </div>
                        {item.shelfMismatch && item.shelfPrice !== undefined && (
                          <div className="text-xs font-semibold text-rose-700">
                            Shelf ${item.shelfPrice.toFixed(2)} ({overcharge >= 0 ? '+' : ''}$
                            {overcharge.toFixed(2)})
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-teal-950/10 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setChartItemKey(normalizeItemKey(item.name));
                          setChartStoreFilter(submission.storeChain);
                          document
                            .getElementById('price-history-chart')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950"
                      >
                        <LineChart className="h-3.5 w-3.5" />
                        <span>Plot Price History</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenExposeCard({
                            submission,
                            item,
                            previousPrice: prior?.price,
                            previousDate: prior?.date,
                          })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-950 px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap hover:bg-teal-900"
                      >
                        <Share className="h-3.5 w-3.5" />
                        <span>Expose Card PNG</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-2 pt-2 text-xs">
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-teal-900/15 bg-white px-3.5 py-2 font-semibold text-teal-900 hover:bg-[#f2f8f6]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-teal-700" />
              <span>Restore Demo Data</span>
            </button>
            <button
              type="button"
              onClick={onClearLocal}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Local Cache</span>
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
