import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { ReceiptSubmission } from '../types';

export interface HistoryPoint {
  submissionId: string;
  purchasedAt: string;
  timestampMs: number;
  storeChain: string;
  cityState: string;
  itemName: string;
  chargedPrice: number;
  shelfMismatch: boolean;
  shelfPrice?: number;
}

interface Props {
  submissions: ReceiptSubmission[];
  selectedItemKey: string;
  selectedStoreFilter: string;
  onSelectItemKey: (key: string) => void;
  onSelectStoreFilter: (store: string) => void;
}

export function normalizeItemKey(name: string): string {
  return name.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function PriceHistoryChart({
  submissions,
  selectedItemKey,
  selectedStoreFilter,
  onSelectItemKey,
  onSelectStoreFilter,
}: Props) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const allItemKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sub of submissions) {
      for (const item of sub.items) {
        const key = normalizeItemKey(item.name);
        if (!key) continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);
  }, [submissions]);

  const effectiveItemKey =
    selectedItemKey && allItemKeys.includes(selectedItemKey)
      ? selectedItemKey
      : allItemKeys[0] ?? '';

  const storeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const sub of submissions) {
      if (sub.items.some((i) => normalizeItemKey(i.name) === effectiveItemKey)) {
        set.add(sub.storeChain);
      }
    }
    return Array.from(set).sort();
  }, [submissions, effectiveItemKey]);

  const points: HistoryPoint[] = useMemo(() => {
    const list: HistoryPoint[] = [];
    for (const sub of submissions) {
      if (selectedStoreFilter !== 'ALL' && sub.storeChain !== selectedStoreFilter) continue;
      for (const item of sub.items) {
        if (normalizeItemKey(item.name) !== effectiveItemKey) continue;
        const ms = new Date(sub.purchasedAt).getTime();
        list.push({
          submissionId: sub.id,
          purchasedAt: sub.purchasedAt,
          timestampMs: Number.isNaN(ms) ? Date.now() : ms,
          storeChain: sub.storeChain,
          cityState: sub.cityState,
          itemName: item.name,
          chargedPrice: item.chargedPrice,
          shelfMismatch: item.shelfMismatch,
          shelfPrice: item.shelfPrice,
        });
      }
    }
    return list.sort((a, b) => a.timestampMs - b.timestampMs);
  }, [submissions, effectiveItemKey, selectedStoreFilter]);

  if (allItemKeys.length === 0) {
    return null;
  }

  const W = 640;
  const H = 220;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 34;

  const prices = points.flatMap((p) =>
    p.shelfPrice !== undefined ? [p.chargedPrice, p.shelfPrice] : [p.chargedPrice]
  );
  const minPrice = prices.length ? Math.floor(Math.min(...prices) * 0.9 * 100) / 100 : 0;
  const maxPrice = prices.length ? Math.ceil(Math.max(...prices) * 1.08 * 100) / 100 : 10;
  const priceSpan = Math.max(0.5, maxPrice - minPrice);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? (padL + (W - padR)) / 2
        : padL + (i / (points.length - 1)) * (W - padL - padR);
    const y = padT + ((maxPrice - p.chargedPrice) / priceSpan) * (H - padT - padB);
    const shelfY =
      p.shelfPrice !== undefined
        ? padT + ((maxPrice - p.shelfPrice) / priceSpan) * (H - padT - padB)
        : undefined;
    return { ...p, x, y, shelfY };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const firstPrice = points[0]?.chargedPrice ?? 0;
  const latestPrice = points[points.length - 1]?.chargedPrice ?? 0;
  const surgePct = firstPrice > 0 ? ((latestPrice - firstPrice) / firstPrice) * 100 : 0;
  const avgPrice =
    points.length > 0
      ? points.reduce((acc, p) => acc + p.chargedPrice, 0) / points.length
      : 0;

  const inspected = activeIdx !== null ? coords[activeIdx] : coords[coords.length - 1];

  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x},${H - padB} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(' ') +
        ` L ${coords[coords.length - 1].x},${H - padB} Z`
      : '';

  return (
    <section className="rounded-2xl border border-teal-950/12 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-base font-bold text-teal-950">
            Item &amp; Store Price-History Chart
          </h3>
        </div>
        {points.length >= 2 && (
          <span
            className={`font-mono text-xs font-bold tabular-nums ${
              surgePct > 0 ? 'text-rose-700' : 'text-teal-700'
            }`}
          >
            {surgePct > 0 ? '+' : ''}
            {surgePct.toFixed(1)}% vs first log
          </span>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-700">
            Tracked Item
          </span>
          <select
            value={effectiveItemKey}
            onChange={(e) => {
              onSelectItemKey(e.target.value);
              onSelectStoreFilter('ALL');
              setActiveIdx(null);
            }}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f9fbfa] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
          >
            {allItemKeys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-700">
            Store Filter
          </span>
          <select
            value={selectedStoreFilter}
            onChange={(e) => {
              onSelectStoreFilter(e.target.value);
              setActiveIdx(null);
            }}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-[#f9fbfa] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Stores ({storeOptions.length})</option>
            {storeOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>
      </div>

      {points.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-xl border border-teal-950/10 bg-[#f5faf8] p-3">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none">
              <defs>
                <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0d7a5f" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#0d7a5f" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((t) => {
                const y = padT + t * (H - padT - padB);
                const val = maxPrice - t * priceSpan;
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="#cbd5e1"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-600 font-mono text-[11px] font-semibold"
                    >
                      ${val.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#priceAreaGrad)" />}

              {coords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#0d7a5f"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polyline}
                />
              )}

              {coords.map((c, idx) => (
                <g
                  key={`${c.submissionId}-${idx}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                >
                  {c.shelfY !== undefined && (
                    <>
                      <line
                        x1={c.x}
                        y1={c.shelfY}
                        x2={c.x}
                        y2={c.y}
                        stroke="#dc2626"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                      />
                      <circle
                        cx={c.x}
                        cy={c.shelfY}
                        r="4.5"
                        fill="#059669"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    </>
                  )}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={activeIdx === idx ? 7.5 : 5.5}
                    fill={c.shelfMismatch ? '#dc2626' : '#0f2420'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={c.x}
                    y={H - 10}
                    textAnchor="middle"
                    className="fill-slate-600 font-mono text-[10px]"
                  >
                    {new Date(c.purchasedAt).toLocaleDateString(undefined, {
                      month: 'numeric',
                      day: 'numeric',
                    })}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-3 font-mono font-semibold tabular-nums text-teal-950">
              <span>{points.length} logs</span>
              <span aria-hidden="true">·</span>
              <span>Avg ${avgPrice.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span>Latest ${latestPrice.toFixed(2)}</span>
            </div>

            {inspected && (
              <div className="font-mono text-xs text-slate-800">
                <span>
                  {inspected.storeChain} ({inspected.cityState}):{' '}
                  <strong className="text-teal-950">${inspected.chargedPrice.toFixed(2)}</strong>
                </span>
                {inspected.shelfPrice !== undefined && (
                  <span className="font-semibold text-rose-700">
                    {' '}
                    vs shelf ${inspected.shelfPrice.toFixed(2)}
                  </span>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-600">No price points match the selected filters.</p>
      )}
    </section>
  );
}
