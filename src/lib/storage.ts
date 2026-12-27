import {
  ClientDocument,
  OrderRecord,
  StudioSettings,
} from '../types';
import {
  createBlankDocument,
  DEFAULT_ORDERS,
  DEFAULT_SETTINGS,
  SAMPLE_DOCUMENT,
} from './constants';

const SETTINGS_KEY = 'nextdraft_studio_settings_v3';
const ORDERS_KEY = 'nextdraft_studio_orders_v3';
const DOCS_KEY = 'nextdraft_studio_docs_v3';
const ACTIVE_DOC_KEY = 'nextdraft_studio_active_doc_v3';

export interface StudioBackupPayload {
  version: 3;
  exportedAt: string;
  settings: StudioSettings;
  orders: OrderRecord[];
  documents: Record<string, ClientDocument>;
  activeDocId: string;
}

function safeRead<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private mode; ignore silently
  }
}

export function loadSettings(): StudioSettings {
  const parsed = safeRead<Partial<StudioSettings>>(SETTINGS_KEY);
  if (!parsed) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    customRates: {
      ...DEFAULT_SETTINGS.customRates,
      ...(parsed.customRates || {}),
    },
  };
}

export function saveSettings(settings: StudioSettings): void {
  safeWrite(SETTINGS_KEY, settings);
}

export function loadOrders(): OrderRecord[] {
  const parsed = safeRead<OrderRecord[]>(ORDERS_KEY);
  if (!Array.isArray(parsed)) return DEFAULT_ORDERS;
  return parsed.map((o) => ({
    ...o,
    payments: Array.isArray(o.payments) ? o.payments : [],
  }));
}

export function saveOrders(orders: OrderRecord[]): void {
  safeWrite(ORDERS_KEY, orders);
}

export function loadDocuments(): Record<string, ClientDocument> {
  const parsed = safeRead<Record<string, ClientDocument>>(DOCS_KEY);
  if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length === 0) {
    return {
      [SAMPLE_DOCUMENT.id]: SAMPLE_DOCUMENT,
    };
  }
  return parsed;
}

export function saveDocuments(docs: Record<string, ClientDocument>): void {
  safeWrite(DOCS_KEY, docs);
}

export function loadActiveDocId(docs: Record<string, ClientDocument>): string {
  const saved = safeRead<string>(ACTIVE_DOC_KEY);
  if (saved && docs[saved]) return saved;
  return Object.keys(docs)[0] || SAMPLE_DOCUMENT.id;
}

export function saveActiveDocId(docId: string): void {
  safeWrite(ACTIVE_DOC_KEY, docId);
}

export function createDocumentForOrder(order: OrderRecord): ClientDocument {
  const blank = createBlankDocument(order.id, order.client);
  return {
    ...blank,
    label: order.client,
    name: order.client,
    title: order.targetRole || '',
    contact: order.country ? `${order.country}` : '',
    rawSource: order.notes || '',
  };
}

export function exportBackupJson(payload: StudioBackupPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nextdraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportOrdersCsv(orders: OrderRecord[]): void {
  const header = [
    'Client',
    'Country',
    'Target Role',
    'Package',
    'Amount USD',
    'Collected USD',
    'Balance USD',
    'Status',
    'Due',
    'Created Date',
    'Notes',
  ];
  const rows = orders.map((o) => {
    const collected = o.payments.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
    const balance = Math.max(0, o.amountUsd - collected);
    return [
      o.client,
      o.country,
      o.targetRole,
      o.pkgLabel,
      o.amountUsd.toFixed(2),
      collected.toFixed(2),
      balance.toFixed(2),
      o.status,
      o.dueLabel,
      o.createdAt.slice(0, 10),
      o.notes,
    ];
  });
  const csv = [header, ...rows]
    .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nextdraft-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseExperienceBlocks(raw: string): Array<{
  header: string;
  role: string;
  company: string;
  dates: string;
  bullets: string[];
}> {
  const blocks = raw
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.map((block) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const header = lines[0] || '';
    const parts = header.split('|').map((p) => p.trim());
    const role = parts[0] || header;
    const company = parts[1] || '';
    const dates = parts[2] || '';
    const bullets = lines
      .slice(1)
      .map((l) => l.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
    return { header, role, company, dates, bullets };
  });
}
