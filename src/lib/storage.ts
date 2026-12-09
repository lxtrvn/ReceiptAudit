import type { ReceiptSubmission, SupabaseConfig } from '../types';

const SUBMISSIONS_KEY = 'pricewatch_submissions_v1';
const SEEDED_FLAG_KEY = 'pricewatch_seeded_v1';
const SUPABASE_CONFIG_KEY = 'pricewatch_supabase_config_v1';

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
];

export function loadSupabaseConfig(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return { url: '', anonKey: '', enabled: false };
    const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
    return {
      url: parsed.url ?? '',
      anonKey: parsed.anonKey ?? '',
      enabled: Boolean(parsed.enabled && parsed.url && parsed.anonKey),
    };
  } catch {
    return { url: '', anonKey: '', enabled: false };
  }
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(SUPABASE_CONFIG_KEY, JSON.stringify(config));
}

export function loadLocalSubmissions(): ReceiptSubmission[] {
  try {
    const seeded = localStorage.getItem(SEEDED_FLAG_KEY);
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    if (!seeded && !raw) {
      localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(DEMO_SUBMISSIONS));
      localStorage.setItem(SEEDED_FLAG_KEY, '1');
      return DEMO_SUBMISSIONS;
    }
    if (!raw) return [];
    return JSON.parse(raw) as ReceiptSubmission[];
  } catch {
    return [];
  }
}

export function saveLocalSubmissions(list: ReceiptSubmission[]): void {
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(list));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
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

export async function testSupabaseConnection(url: string, anonKey: string): Promise<{
  ok: boolean;
  message: string;
}> {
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

export async function fetchSubmissions(config: SupabaseConfig): Promise<{
  submissions: ReceiptSubmission[];
  remoteError?: string;
}> {
  const local = loadLocalSubmissions();
  if (!config.enabled || !config.url || !config.anonKey) {
    return { submissions: sortByNewest(local) };
  }

  try {
    const endpoint = `${cleanSupabaseUrl(
      config.url
    )}/rest/v1/receipt_submissions?select=*&order=purchased_at.desc&limit=250`;

    const res = await fetch(endpoint, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Supabase HTTP ${res.status}: ${await res.text()}`);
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

    const byId = new Map<string, ReceiptSubmission>();
    for (const s of local) byId.set(s.id, s);
    for (const s of remote) byId.set(s.id, s);

    return { submissions: sortByNewest(Array.from(byId.values())) };
  } catch (err) {
    return {
      submissions: sortByNewest(local),
      remoteError: err instanceof Error ? err.message : 'Failed to fetch from Supabase',
    };
  }
}

export async function saveSubmission(
  submission: ReceiptSubmission,
  config: SupabaseConfig
): Promise<{ saved: ReceiptSubmission; remoteError?: string }> {
  const local = loadLocalSubmissions();
  saveLocalSubmissions([submission, ...local]);

  if (!config.enabled || !config.url || !config.anonKey) {
    return { saved: submission };
  }

  try {
    const endpoint = `${cleanSupabaseUrl(config.url)}/rest/v1/receipt_submissions`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        id: submission.id,
        created_at: submission.createdAt,
        purchased_at: submission.purchasedAt,
        store_chain: submission.storeChain,
        city_state: submission.cityState,
        capture_type: submission.captureType,
        items: submission.items,
        notes: submission.notes ?? null,
      }),
    });

    if (!res.ok) {
      throw new Error(`Supabase HTTP ${res.status}: ${await res.text()}`);
    }

    return { saved: { ...submission, source: 'supabase' } };
  } catch (err) {
    return {
      saved: submission,
      remoteError: err instanceof Error ? err.message : 'Saved locally; Supabase sync failed',
    };
  }
}

export function resetDemoData(): ReceiptSubmission[] {
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(DEMO_SUBMISSIONS));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
  return DEMO_SUBMISSIONS;
}

export function clearLocalSubmissions(): void {
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify([]));
  localStorage.setItem(SEEDED_FLAG_KEY, '1');
}

function sortByNewest(list: ReceiptSubmission[]): ReceiptSubmission[] {
  return [...list].sort(
    (a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime()
  );
}
