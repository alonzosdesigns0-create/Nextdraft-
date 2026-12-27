import {
  ClientDocument,
  CurrencyCode,
  FxRateConfig,
  OrderRecord,
  OrderStatus,
  PackageId,
  PackageSpec,
  StudioSettings,
} from '../types';

export const DEFAULT_FX_RATES: Record<CurrencyCode, FxRateConfig> = {
  USD: { code: 'USD', symbol: '$', label: 'USD', countryHint: 'United States / Global', rate: 1 },
  TTD: { code: 'TTD', symbol: 'TT$', label: 'TTD', countryHint: 'Trinidad & Tobago', rate: 6.794 },
  JMD: { code: 'JMD', symbol: 'J$', label: 'JMD', countryHint: 'Jamaica', rate: 158.65 },
  BBD: { code: 'BBD', symbol: 'Bds$', label: 'BBD', countryHint: 'Barbados', rate: 2.003 },
  GYD: { code: 'GYD', symbol: 'G$', label: 'GYD', countryHint: 'Guyana', rate: 209.51 },
};

export const CURRENCY_LIST: CurrencyCode[] = ['USD', 'TTD', 'JMD', 'BBD', 'GYD'];

export const PAYMENT_METHODS = [
  'PayPal (USD)',
  'Wise',
  'Local Bank Transfer',
  'MoneyGram / Western Union',
  'Cash (Local)',
] as const;

export const ORDER_STATUSES: OrderStatus[] = [
  'Lead',
  'Deposit Paid',
  'In Progress',
  'Preview Sent',
  'Paid',
  'Delivered',
];

export const PACKAGES: Record<PackageId, PackageSpec> = {
  cv: {
    id: 'cv',
    tierLabel: 'Starter',
    name: 'CV / Resume Refresh',
    audience: 'For candidates updating an existing CV',
    usd: 15,
    turnaround: '24 hours',
    revisions: '1 revision round',
    highlights: [
      'Clean, ATS-parseable single-column layout',
      'Fact-checked action-verb rewrite and typo cleanup',
      '1 free round of minor edits',
      'Print-ready PDF + editable text copy',
    ],
  },
  bundle: {
    id: 'bundle',
    tierLabel: 'Best Value',
    name: 'Interview-Ready Bundle',
    audience: 'For active job applicants across the region',
    usd: 20,
    turnaround: '24 hours',
    revisions: '2 revision rounds',
    featured: true,
    highlights: [
      'Everything in CV / Resume Refresh',
      'Matching custom cover letter PDF',
      'Role-specific ATS keyword gap audit',
      '2 rounds of fast revisions',
    ],
  },
  express: {
    id: 'express',
    tierLabel: 'Priority',
    name: '12-Hr Express Rush',
    audience: 'For urgent deadlines and remote applications',
    usd: 30,
    turnaround: '12 hours',
    revisions: '2 priority rounds',
    highlights: [
      'Full CV + Cover Letter Bundle',
      'Guaranteed 12-hour first preview',
      'LinkedIn headline & About section rewrite',
      'Priority WhatsApp support',
    ],
  },
};

export const PACKAGE_LIST: PackageSpec[] = [
  PACKAGES.cv,
  PACKAGES.bundle,
  PACKAGES.express,
];

export const DEFAULT_SETTINGS: StudioSettings = {
  currency: 'USD',
  whatsapp: '',
  paymentDetails: '',
  spots: 3,
  docTheme: 'crest',
  customRates: {
    USD: 1,
    TTD: 6.794,
    JMD: 158.65,
    BBD: 2.003,
    GYD: 209.51,
  },
  ratesUpdatedAt: 'Baseline reference rates',
};

export function createBlankDocument(id = `doc-${Date.now()}`, name = ''): ClientDocument {
  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  return {
    id,
    label: name || 'Untitled Draft',
    updatedAt: new Date().toISOString(),
    name,
    title: '',
    contact: '',
    summary: '',
    exp: '',
    edu: '',
    skills: '',
    clDate: today,
    clRecipient: 'Hiring Manager',
    clCompany: '',
    clBody: '',
    rawSource: '',
    targetJob: '',
    linkedInHeadline: '',
    linkedInAbout: '',
  };
}

export const SAMPLE_DOCUMENT: ClientDocument = {
  id: 'sample-devon',
  label: 'Devon Campbell (Sample)',
  updatedAt: new Date().toISOString(),
  name: 'Devon Campbell',
  title: 'Customer Operations & Support Specialist',
  contact: '+1 (868) 555-0148 · devon.campbell@email.com · Port of Spain, T&T',
  summary:
    'Detail-driven customer operations specialist with 4+ years supporting Caribbean and North American clients across phone, live chat, and email. Consistently maintains 96%+ satisfaction scores while cutting repeat ticket callbacks.',
  exp: `Senior Customer Support Rep | IslandLink BPO | 2024 – Present
- Resolved 60+ daily client inquiries via Zendesk and WhatsApp with a 97% CSAT rating.
- Trained 6 new hires on escalation workflows, reducing repeat callbacks by 22%.

Administrative & Sales Assistant | Metro Supply Co. | 2022 – 2024
- Managed client invoicing, order tracking, and vendor scheduling for 120+ accounts.
- Prepared weekly inventory and sales reports in Excel and Google Sheets.`,
  edu: `BSc. Management Studies (Upper Second Class) — University of the West Indies (2022)
Google Workspace & Customer Service Essentials Certificate (2025)`,
  skills:
    'Client Relations, Zendesk, Google Workspace, Microsoft Excel, CRM Management, Data Entry, Remote Collaboration, Written Communication',
  clDate: 'December 27, 2026',
  clRecipient: 'Hiring Manager',
  clCompany: 'Caribbean Remote Operations Ltd.',
  clBody: `I am writing to express my interest in the Customer Operations & Support Specialist role. With over four years of experience supporting regional and international clients across phone, email, and live chat, I bring a calm, solutions-focused approach and strong attention to detail.

In my current role at IslandLink BPO, I handle 60+ daily inquiries while maintaining a 97% customer satisfaction rating and training new team members on streamlined escalation workflows—reducing repeat callbacks by 22%. Previously, I supported invoicing and vendor coordination for 120+ accounts at Metro Supply Co.

I would welcome the chance to bring this same reliability and clear communication to your team. Thank you for considering my application, and I look forward to speaking with you soon.`,
  rawSource: `Devon Campbell, Port of Spain Trinidad. Phone +1 (868) 555-0148, devon.campbell@email.com.
Worked at IslandLink BPO since 2024 as Senior Customer Support Rep. Handled over 60 inquiries a day on Zendesk and WhatsApp, kept a 97% CSAT score. Trained 6 new hires on escalation workflows and that cut repeat callbacks by 22%.
Before that worked at Metro Supply Co from 2022 to 2024 as Administrative & Sales Assistant. Handled invoicing, order tracking, vendor scheduling for 120+ accounts. Did weekly inventory and sales reports in Excel and Google Sheets.
BSc Management Studies (Upper Second Class) from UWI, graduated 2022. Also did Google Workspace & Customer Service Essentials Certificate in 2025.
Skills: Client Relations, Zendesk, Google Workspace, Microsoft Excel, CRM Management, Data Entry, Remote Collaboration, Written Communication.`,
  targetJob: `Customer Operations & Support Specialist (Remote - Caribbean / US EST)
We are seeking an organized, customer-first specialist to manage inbound inquiries across email, live chat, Zendesk, and WhatsApp.
Responsibilities:
- Resolve 50+ daily client tickets accurately while maintaining high CSAT scores.
- Document escalation workflows and assist with onboarding new support agents.
- Track client orders, invoicing, and weekly performance reports using Excel or Google Sheets.
Requirements:
- 3+ years in customer support, BPO operations, or client administration.
- Strong written communication and remote collaboration habits.
- Familiarity with CRM tools, data entry, and SLA adherence.`,
  linkedInHeadline:
    'Customer Operations & Support Specialist | 97% CSAT · Zendesk & WhatsApp · Remote Caribbean & US EST',
  linkedInAbout:
    'Customer operations specialist with 4+ years supporting Caribbean and North American clients across phone, live chat, and email. At IslandLink BPO I resolve 60+ daily inquiries with a 97% CSAT rating and onboard new hires on streamlined escalation workflows that reduced repeat callbacks by 22%. Previously coordinated invoicing and scheduling for 120+ accounts at Metro Supply Co. Open to remote customer operations and support specialist roles.',
};

export const DEFAULT_ORDERS: OrderRecord[] = [
  {
    id: 'sample-maya',
    sample: true,
    client: 'Maya Pierre',
    country: 'Trinidad & Tobago',
    pkgId: 'bundle',
    pkgLabel: 'Interview-Ready Bundle',
    amountUsd: 20,
    payments: [
      { id: 'p-1', amountUsd: 10, method: 'Local Bank Transfer', date: '2026-12-22', note: '50% deposit' },
      { id: 'p-2', amountUsd: 10, method: 'Local Bank Transfer', date: '2026-12-23', note: 'Final balance on approval' },
    ],
    status: 'Delivered',
    targetRole: 'Executive Administrative Assistant',
    createdAt: '2026-12-22T14:00:00.000Z',
    dueLabel: 'Delivered',
    notes: 'Approved after 1 minor spacing revision.',
  },
  {
    id: 'sample-kemar',
    sample: true,
    client: 'Kemar Reid',
    country: 'Jamaica',
    pkgId: 'cv',
    pkgLabel: 'CV / Resume Refresh',
    amountUsd: 15,
    payments: [
      { id: 'p-3', amountUsd: 7.5, method: 'PayPal (USD)', date: '2026-12-26', note: 'Deposit received' },
    ],
    status: 'Deposit Paid',
    targetRole: 'Warehouse & Logistics Coordinator',
    createdAt: '2026-12-26T09:30:00.000Z',
    dueLabel: 'Tomorrow · 24h',
    notes: 'Voice note transcribed; awaiting confirmation on forklift certification date.',
  },
];

export function formatMoney(
  usdAmount: number,
  code: CurrencyCode,
  customRates?: Record<CurrencyCode, number>,
  includeCode = false
): string {
  const cfg = DEFAULT_FX_RATES[code] || DEFAULT_FX_RATES.USD;
  const rate = customRates?.[code] ?? cfg.rate;
  const raw = usdAmount * rate;
  const formatted =
    code === 'USD'
      ? Number.isInteger(raw)
        ? raw.toLocaleString('en-US')
        : raw.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : rate >= 20
        ? Math.round(raw / 10) * 10
        : Math.round(raw * 100) / 100;
  const numStr = typeof formatted === 'number' ? formatted.toLocaleString('en-US') : formatted;
  return `${cfg.symbol}${numStr}${includeCode ? ` ${code}` : ''}`;
}

export function getOrderCollectedUsd(order: OrderRecord): number {
  const sum = order.payments.reduce((acc, p) => acc + (Number(p.amountUsd) || 0), 0);
  return Math.round(sum * 100) / 100;
}

export function getOrderBalanceUsd(order: OrderRecord): number {
  return Math.max(0, Math.round((order.amountUsd - getOrderCollectedUsd(order)) * 100) / 100);
}
