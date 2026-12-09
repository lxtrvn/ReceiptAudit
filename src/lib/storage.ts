import type { ReceiptSubmission, SupabaseConfig } from '../types';

const SUBMISSIONS_KEY = 'pricewatch_submissions_v1';
const SEEDED_FLAG_KEY = 'pricewatch_seeded_v1';
const SEEDED_VERSION_KEY = 'pricewatch_demo_seed_version';
const CURRENT_DEMO_SEED_VERSION = '2';
const SUPABASE_CONFIG_KEY = 'pricewatch_supabase_config_v1';
const OUTBOX_KEY = 'pricewatch_sync_outbox_v1';
const LAST_SYNC_KEY = 'pricewatch_last_sync_v1';

const DEMO_SUBMISSIONS: ReceiptSubmission[] = [
  {
    id: 'demo-1',
    createdAt: '2026-11-12T18:10:00.000Z',
    purchasedAt: '2026-11-12T18:05',
    storeChain: 'Kroger',
    cityState: 'Denver, CO',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-1-a',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 6.49,
        shelfMismatch: true,
        shelfPrice: 5.29,
      },
      {
        id: 'demo-1-b',
        name: 'LARGE BROWN EGGS 12CT',
        upc: '001111060903',
        chargedPrice: 4.49,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-2',
    createdAt: '2026-11-21T14:22:00.000Z',
    purchasedAt: '2026-11-21T14:20',
    storeChain: 'Kroger',
    cityState: 'Denver, CO',
    captureType: 'esl',
    source: 'local',
    items: [
      {
        id: 'demo-2-a',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 6.79,
        shelfMismatch: true,
        shelfPrice: 5.49,
      },
    ],
  },
  {
    id: 'demo-3',
    createdAt: '2026-12-02T11:45:00.000Z',
    purchasedAt: '2026-12-02T11:40',
    storeChain: 'Safeway',
    cityState: 'Boulder, CO',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-3-a',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 6.99,
        shelfMismatch: false,
      },
      {
        id: 'demo-3-b',
        name: 'HASS AVOCADOS BAG 4CT',
        chargedPrice: 5.99,
        shelfMismatch: true,
        shelfPrice: 3.99,
      },
    ],
  },
  {
    id: 'demo-4',
    createdAt: '2026-12-05T16:15:00.000Z',
    purchasedAt: '2026-12-05T16:12',
    storeChain: 'Kroger',
    cityState: 'Denver, CO',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-4-a',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 7.19,
        shelfMismatch: true,
        shelfPrice: 5.79,
      },
      {
        id: 'demo-4-b',
        name: 'LARGE BROWN EGGS 12CT',
        upc: '001111060903',
        chargedPrice: 5.19,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-5',
    createdAt: '2026-10-18T10:30:00.000Z',
    purchasedAt: '2026-10-18T10:25',
    storeChain: 'Walmart',
    cityState: 'Austin, TX',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-5-a',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 5.98,
        shelfMismatch: false,
      },
      {
        id: 'demo-5-b',
        name: 'GROUND BEEF 80/20 1LB',
        upc: '007874211450',
        chargedPrice: 4.86,
        shelfMismatch: false,
      },
      {
        id: 'demo-5-c',
        name: 'GREEK PLAIN YOGURT 32OZ',
        upc: '007874208120',
        chargedPrice: 3.74,
        shelfMismatch: true,
        shelfPrice: 3.12,
      },
    ],
  },
  {
    id: 'demo-6',
    createdAt: '2026-10-27T17:18:00.000Z',
    purchasedAt: '2026-10-27T17:15',
    storeChain: 'ALDI',
    cityState: 'Columbus, OH',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-6-a',
        name: 'LARGE BROWN EGGS 12CT',
        upc: '001111060903',
        chargedPrice: 3.89,
        shelfMismatch: false,
      },
      {
        id: 'demo-6-b',
        name: 'GREEK PLAIN YOGURT 32OZ',
        upc: '007874208120',
        chargedPrice: 3.49,
        shelfMismatch: false,
      },
      {
        id: 'demo-6-c',
        name: 'GROUND BEEF 80/20 1LB',
        upc: '007874211450',
        chargedPrice: 4.69,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-7',
    createdAt: '2026-11-04T13:50:00.000Z',
    purchasedAt: '2026-11-04T13:45',
    storeChain: 'Target',
    cityState: 'Minneapolis, MN',
    captureType: 'esl',
    source: 'local',
    items: [
      {
        id: 'demo-7-a',
        name: 'ORANGE JUICE NO PULP 52OZ',
        upc: '004850000175',
        chargedPrice: 4.79,
        shelfMismatch: true,
        shelfPrice: 3.99,
      },
      {
        id: 'demo-7-b',
        name: 'EXTRA VIRGIN OLIVE OIL 500ML',
        upc: '004178900210',
        chargedPrice: 10.49,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-8',
    createdAt: '2026-11-16T19:08:00.000Z',
    purchasedAt: '2026-11-16T19:04',
    storeChain: 'H-E-B',
    cityState: 'San Antonio, TX',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-8-a',
        name: 'HASS AVOCADOS BAG 4CT',
        upc: '004122065810',
        chargedPrice: 4.28,
        shelfMismatch: false,
      },
      {
        id: 'demo-8-b',
        name: 'GROUND BEEF 80/20 1LB',
        upc: '007874211450',
        chargedPrice: 5.49,
        shelfMismatch: true,
        shelfPrice: 4.79,
      },
      {
        id: 'demo-8-c',
        name: 'ORANGE JUICE NO PULP 52OZ',
        upc: '004850000175',
        chargedPrice: 4.98,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-9',
    createdAt: '2026-11-24T12:12:00.000Z',
    purchasedAt: '2026-11-24T12:10',
    storeChain: "Trader Joe's",
    cityState: 'Seattle, WA',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-9-a',
        name: 'SOURDOUGH ARTISAN LOAF',
        upc: '000041928311',
        chargedPrice: 4.49,
        shelfMismatch: false,
      },
      {
        id: 'demo-9-b',
        name: 'GREEK PLAIN YOGURT 32OZ',
        upc: '007874208120',
        chargedPrice: 4.29,
        shelfMismatch: false,
      },
      {
        id: 'demo-9-c',
        name: 'LARGE BROWN EGGS 12CT',
        upc: '001111060903',
        chargedPrice: 4.79,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-10',
    createdAt: '2026-11-29T15:42:00.000Z',
    purchasedAt: '2026-11-29T15:38',
    storeChain: 'Publix',
    cityState: 'Tampa, FL',
    captureType: 'esl',
    source: 'local',
    items: [
      {
        id: 'demo-10-a',
        name: 'ORANGE JUICE NO PULP 52OZ',
        upc: '004850000175',
        chargedPrice: 5.69,
        shelfMismatch: true,
        shelfPrice: 4.49,
      },
      {
        id: 'demo-10-b',
        name: 'SOURDOUGH ARTISAN LOAF',
        upc: '000041928311',
        chargedPrice: 5.49,
        shelfMismatch: true,
        shelfPrice: 4.79,
      },
    ],
  },
  {
    id: 'demo-11',
    createdAt: '2026-12-04T11:20:00.000Z',
    purchasedAt: '2026-12-04T11:16',
    storeChain: 'Whole Foods Market',
    cityState: 'Portland, OR',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-11-a',
        name: 'EXTRA VIRGIN OLIVE OIL 500ML',
        upc: '004178900210',
        chargedPrice: 12.99,
        shelfMismatch: true,
        shelfPrice: 10.99,
      },
      {
        id: 'demo-11-b',
        name: 'SOURDOUGH ARTISAN LOAF',
        upc: '000041928311',
        chargedPrice: 5.99,
        shelfMismatch: false,
      },
      {
        id: 'demo-11-c',
        name: 'ORGANIC WHOLE MILK 1 GAL',
        upc: '001111041660',
        chargedPrice: 7.49,
        shelfMismatch: false,
      },
    ],
  },
  {
    id: 'demo-12',
    createdAt: '2026-12-07T18:35:00.000Z',
    purchasedAt: '2026-12-07T18:31',
    storeChain: 'Walmart',
    cityState: 'Austin, TX',
    captureType: 'receipt',
    source: 'local',
    items: [
      {
        id: 'demo-12-a',
        name: 'GROUND BEEF 80/20 1LB',
        upc: '007874211450',
        chargedPrice: 5.94,
        shelfMismatch: true,
        shelfPrice: 4.98,
      },
      {
        id: 'demo-12-b',
        name: 'LARGE BROWN EGGS 12CT',
        upc: '001111060903',
        chargedPrice: 5.48,
        shelfMismatch: true,
        shelfPrice: 4.64,
      },
      {
        id: 'demo-12-c',
        name: 'HASS AVOCADOS BAG 4CT',
        upc: '004122065810',
        chargedPrice: 4.96,
        shelfMismatch: false,
      },
    ],
  },
];

function getEnvSupabaseDefaults(): { url: string; anonKey: string } {
  const url =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
      ? String(import.meta.env.VITE_SUPABASE_URL).trim()
      : '';
  const anonKey =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY
      ? String(import.meta.env.VITE_SUPABASE_ANON_KEY).trim()
      : '';
  return { url, anonKey };
}

export function loadSupabaseConfig(): SupabaseConfig {
  const envDefaults = getEnvSupabaseDefaults();
  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) {
      return {
        url: envDefaults.url,
        anonKey: envDefaults.anonKey,
        enabled: Boolean(envDefaults.url && envDefaults.anonKey),
      };
    }
    const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
    const url = parsed.url ?? envDefaults.url;
    const anonKey = parsed.anonKey ?? envDefaults.anonKey;
    return {
      url,
      anonKey,
      enabled: Boolean(parsed.enabled && url && anonKey),
    };
  } catch {
    return {
      url: envDefaults.url,
      anonKey: envDefaults.anonKey,
      enabled: Boolean(envDefaults.url && envDefaults.anonKey),
    };
  }
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(config));
}

export function loadPendingOutboxIds(): string[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function savePendingOutboxIds(ids: string[]): void {
  const unique = Array.from(new Set(ids));
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(unique));
}

function enqueueOutboxId(id: string): string[] {
  const current = loadPendingOutboxIds();
  const next = Array.from(new Set([...current, id]));
  savePendingOutboxIds(next);
  return next;
}

function dequeueOutboxIds(syncedIds: string[]): string[] {
  const syncedSet = new Set(syncedIds);
  const next = loadPendingOutboxIds().filter((id) => !syncedSet.has(id));
  savePendingOutboxIds(next);
  return next;
}

export function loadLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

function recordLastSyncedNow(): string {
  const ts = new Date().toISOString();
  try {
    localStorage.setItem(LAST_SYNC_KEY, ts);
  } catch {
    // Ignore storage quota errors
  }
  return ts;
}

export function loadLocalSubmissions(): ReceiptSubmission[] {
  try {
    const seeded = localStorage.getItem(SEEDED_FLAG_KEY);
    const seedVersion = localStorage.getItem(SEEDED_VERSION_KEY);
    const raw = localStorage.getItem(SUBMISSIONS_KEY);

    if (!seeded && !raw) {
      const initial = sortByNewest(DEMO_SUBMISSIONS);
      localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(initial));
      localStorage.setItem(SEEDED_FLAG_KEY, '1');
      localStorage.setItem(SEEDED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
      return initial;
    }
    if (!raw) return [];

    const existing = JSON.parse(raw) as ReceiptSubmission[];
    if (seedVersion !== CURRENT_DEMO_SEED_VERSION && existing.length > 0) {
      const existingIds = new Set(existing.map((s) => s.id));
      const newDemos = DEMO_SUBMISSIONS.filter((d) => !existingIds.has(d.id));
      const merged = [...existing, ...newDemos];
      localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(merged));
      localStorage.setItem(SEEDED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
      return merged;
    }

    return existing;
  } catch {
    return [];
  }
}

export function saveLocalSubmissions(list: ReceiptSubmission[]): void {
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(list));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
  localStorage.setItem(SEEDED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
}

function cleanSupabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

interface SupabaseRow {
  id: string;
  created_at: string;
  purchased_at: string;
  store_chain: string;
  city_state: string;
  capture_type: 'receipt' | 'esl';
  items: ReceiptSubmission['items'];
  notes?: string | null;
}

function toSupabaseRow(submission: ReceiptSubmission): SupabaseRow {
  return {
    id: submission.id,
    created_at: submission.createdAt,
    purchased_at: submission.purchasedAt,
    store_chain: submission.storeChain,
    city_state: submission.cityState,
    capture_type: submission.captureType,
    items: submission.items,
    notes: submission.notes ?? null,
  };
}

async function postIdempotentBatch(
  submissions: ReceiptSubmission[],
  config: SupabaseConfig
): Promise<void> {
  if (submissions.length === 0) return;

  const endpoint = `${cleanSupabaseUrl(
    config.url
  )}/rest/v1/receipt_submissions?on_conflict=id`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: config.anonKey.trim(),
      Authorization: `Bearer ${config.anonKey.trim()}`,
      Prefer: 'resolution=ignore-duplicates,return=representation',
    },
    body: JSON.stringify(submissions.map(toSupabaseRow)),
  });

  if (!res.ok) {
    throw new Error(`Supabase HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
  }
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; message: string }> {
  const cleanedUrl = cleanSupabaseUrl(url);
  if (!cleanedUrl || !anonKey.trim()) {
    return { ok: false, message: 'Enter both Supabase Project URL and Anon Key.' };
  }

  try {
    const endpoint = `${cleanedUrl}/rest/v1/receipt_submissions?select=id&limit=1`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: anonKey.trim(),
        Authorization: `Bearer ${anonKey.trim()}`,
      },
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, message: `HTTP ${res.status}: ${text.slice(0, 120)}` };
    }
    return { ok: true, message: 'Connected to receipt_submissions table.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Network error reaching Supabase',
    };
  }
}

export async function flushSyncOutbox(config: SupabaseConfig): Promise<{
  syncedCount: number;
  pendingCount: number;
  lastSyncedAt: string | null;
  remoteError?: string;
}> {
  const pendingIds = loadPendingOutboxIds();
  if (pendingIds.length === 0) {
    return {
      syncedCount: 0,
      pendingCount: 0,
      lastSyncedAt: loadLastSyncedAt(),
    };
  }

  if (!config.enabled || !config.url || !config.anonKey) {
    return {
      syncedCount: 0,
      pendingCount: pendingIds.length,
      lastSyncedAt: loadLastSyncedAt(),
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      pendingCount: pendingIds.length,
      lastSyncedAt: loadLastSyncedAt(),
      remoteError: 'Device offline; queued for sync when back online.',
    };
  }

  const local = loadLocalSubmissions();
  const byId = new Map(local.map((s) => [s.id, s]));
  const toSync: ReceiptSubmission[] = [];
  const orphanIds: string[] = [];

  for (const id of pendingIds) {
    const match = byId.get(id);
    if (match) {
      toSync.push(match);
    } else {
      orphanIds.push(id);
    }
  }

  if (orphanIds.length > 0) {
    dequeueOutboxIds(orphanIds);
  }

  if (toSync.length === 0) {
    return {
      syncedCount: 0,
      pendingCount: loadPendingOutboxIds().length,
      lastSyncedAt: loadLastSyncedAt(),
    };
  }

  try {
    await postIdempotentBatch(toSync, config);
    const syncedSet = new Set(toSync.map((s) => s.id));
    const remaining = dequeueOutboxIds(Array.from(syncedSet));
    const updatedLocal = local.map((s) =>
      syncedSet.has(s.id) ? { ...s, source: 'supabase' as const } : s
    );
    saveLocalSubmissions(updatedLocal);
    const lastSyncedAt = recordLastSyncedNow();
    return {
      syncedCount: toSync.length,
      pendingCount: remaining.length,
      lastSyncedAt,
    };
  } catch (err) {
    return {
      syncedCount: 0,
      pendingCount: loadPendingOutboxIds().length,
      lastSyncedAt: loadLastSyncedAt(),
      remoteError: err instanceof Error ? err.message : 'Outbox sync failed',
    };
  }
}

export async function fetchSubmissions(config: SupabaseConfig): Promise<{
  submissions: ReceiptSubmission[];
  pendingCount: number;
  lastSyncedAt: string | null;
  remoteError?: string;
}> {
  if (!config.enabled || !config.url || !config.anonKey) {
    return {
      submissions: sortByNewest(loadLocalSubmissions()),
      pendingCount: loadPendingOutboxIds().length,
      lastSyncedAt: loadLastSyncedAt(),
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      submissions: sortByNewest(loadLocalSubmissions()),
      pendingCount: loadPendingOutboxIds().length,
      lastSyncedAt: loadLastSyncedAt(),
      remoteError: 'Offline mode — showing cached ledger.',
    };
  }

  // Flush queued local submissions before pulling remote state
  const flushResult = await flushSyncOutbox(config);
  const local = loadLocalSubmissions();

  try {
    const endpoint = `${cleanSupabaseUrl(
      config.url
    )}/rest/v1/receipt_submissions?select=*&order=purchased_at.desc&limit=250`;

    const res = await fetch(endpoint, {
      headers: {
        apikey: config.anonKey.trim(),
        Authorization: `Bearer ${config.anonKey.trim()}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Supabase HTTP ${res.status}: ${(await res.text()).slice(0, 140)}`);
    }

    const rows = (await res.json()) as SupabaseRow[];
    const remote: ReceiptSubmission[] = rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      purchasedAt: r.purchased_at,
      storeChain: r.store_chain,
      cityState: r.city_state,
      captureType: r.capture_type,
      items: Array.isArray(r.items) ? r.items : [],
      notes: r.notes ?? undefined,
      source: 'supabase',
    }));

    const pendingSet = new Set(loadPendingOutboxIds());
    const byId = new Map<string, ReceiptSubmission>();
    for (const s of local) byId.set(s.id, s);
    for (const s of remote) {
      if (!pendingSet.has(s.id)) {
        byId.set(s.id, s);
      }
    }

    const merged = sortByNewest(Array.from(byId.values()));
    saveLocalSubmissions(merged);
    const lastSyncedAt = recordLastSyncedNow();

    return {
      submissions: merged,
      pendingCount: pendingSet.size,
      lastSyncedAt,
      remoteError: flushResult.remoteError,
    };
  } catch (err) {
    return {
      submissions: sortByNewest(local),
      pendingCount: loadPendingOutboxIds().length,
      lastSyncedAt: loadLastSyncedAt(),
      remoteError: err instanceof Error ? err.message : 'Failed to fetch from Supabase',
    };
  }
}

export async function saveSubmission(
  submission: ReceiptSubmission,
  config: SupabaseConfig
): Promise<{
  saved: ReceiptSubmission;
  pendingCount: number;
  queued: boolean;
  remoteError?: string;
}> {
  const local = loadLocalSubmissions();
  saveLocalSubmissions([submission, ...local]);

  if (!config.enabled || !config.url || !config.anonKey) {
    return {
      saved: submission,
      pendingCount: loadPendingOutboxIds().length,
      queued: false,
    };
  }

  enqueueOutboxId(submission.id);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      saved: submission,
      pendingCount: loadPendingOutboxIds().length,
      queued: true,
      remoteError: 'Device offline; queued for automatic sync.',
    };
  }

  try {
    await postIdempotentBatch([submission], config);
    const remaining = dequeueOutboxIds([submission.id]);
    const synced: ReceiptSubmission = { ...submission, source: 'supabase' };
    saveLocalSubmissions(
      loadLocalSubmissions().map((s) => (s.id === submission.id ? synced : s))
    );
    recordLastSyncedNow();
    return {
      saved: synced,
      pendingCount: remaining.length,
      queued: false,
    };
  } catch (err) {
    return {
      saved: submission,
      pendingCount: loadPendingOutboxIds().length,
      queued: true,
      remoteError: err instanceof Error ? err.message : 'Saved locally; queued for sync',
    };
  }
}

export function resetDemoData(): ReceiptSubmission[] {
  const sorted = sortByNewest(DEMO_SUBMISSIONS);
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(sorted));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
  localStorage.setItem(SEEDED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
  savePendingOutboxIds([]);
  return sorted;
}

export function clearLocalSubmissions(): void {
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify([]));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
  localStorage.setItem(SEEDED_VERSION_KEY, CURRENT_DEMO_SEED_VERSION);
  savePendingOutboxIds([]);
}

function sortByNewest(list: ReceiptSubmission[]): ReceiptSubmission[] {
  return [...list].sort(
    (a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()
  );
}
