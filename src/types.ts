export type CurrencyCode = 'USD' | 'TTD' | 'JMD' | 'BBD' | 'GYD';

export type PackageId = 'cv' | 'bundle' | 'express';

export type OrderStatus =
  | 'Lead'
  | 'Deposit Paid'
  | 'In Progress'
  | 'Preview Sent'
  | 'Paid'
  | 'Delivered';

export type DocMode = 'cv' | 'cover';

export type DocTheme = 'crest' | 'ats';

export type ActiveTab = 'storefront' | 'studio' | 'scripts' | 'orders';

export interface FxRateConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  countryHint: string;
  rate: number;
}

export interface PackageSpec {
  id: PackageId;
  tierLabel: string;
  name: string;
  audience: string;
  usd: number;
  turnaround: string;
  revisions: string;
  highlights: string[];
  featured?: boolean;
}

export interface ClientDocument {
  id: string;
  label: string;
  updatedAt: string;
  name: string;
  title: string;
  contact: string;
  summary: string;
  exp: string;
  edu: string;
  skills: string;
  clDate: string;
  clRecipient: string;
  clCompany: string;
  clBody: string;
  rawSource: string;
  targetJob: string;
  linkedInHeadline: string;
  linkedInAbout: string;
}

export interface PaymentEntry {
  id: string;
  amountUsd: number;
  method: string;
  date: string;
  note: string;
}

export interface OrderRecord {
  id: string;
  client: string;
  country: string;
  pkgId: PackageId;
  pkgLabel: string;
  amountUsd: number;
  payments: PaymentEntry[];
  status: OrderStatus;
  targetRole: string;
  createdAt: string;
  dueLabel: string;
  notes: string;
  sample?: boolean;
}

export interface StudioSettings {
  currency: CurrencyCode;
  whatsapp: string;
  paymentDetails: string;
  spots: number;
  docTheme: DocTheme;
  customRates: Record<CurrencyCode, number>;
  ratesUpdatedAt: string;
}

export interface IntakeSourceCitation {
  url: string;
  title?: string;
}

export interface IntakeAnalysisResult {
  extracted: {
    name: string;
    title: string;
    contact: string;
    summary: string;
    exp: string;
    edu: string;
    skills: string;
    clCompany: string;
    clRecipient: string;
    linkedInHeadline?: string;
    linkedInAbout?: string;
  };
  missingFields: string[];
  unverifiedOrAmbiguous: {
    item: string;
    quote: string;
    reason: string;
  }[];
  detectedLanguage: string;
  evidenceNotes: string[];
  linkedInMeta?: {
    canonicalUrl: string;
    accessStatus: 'full' | 'partial' | 'blocked';
    compiledSourceText: string;
    sources: IntakeSourceCitation[];
  };
}

export interface AuditAnalysisResult {
  factCheckStatus: 'verified' | 'warnings' | 'unverified_claims';
  executiveSummary: string;
  factIssues: {
    severity: 'critical' | 'warning' | 'info';
    claim: string;
    sourceEvidence: string;
    recommendation: string;
  }[];
  atsChecklist: {
    check: string;
    passed: boolean;
    detail: string;
  }[];
  keywordAnalysis: {
    hasTargetJob: boolean;
    matched: string[];
    missing: string[];
    suggestedPlacements: {
      keyword: string;
      where: string;
      truthfulNote: string;
    }[];
  };
}

export interface PolishResult {
  mode: 'cv_summary' | 'cv_experience' | 'cover_letter' | 'linkedin';
  polishedText: string;
  linkedInHeadline?: string;
  linkedInAbout?: string;
  changesMade: {
    before: string;
    after: string;
    rationale: string;
  }[];
  preservedFacts: string[];
  followUpQuestions: string[];
}

export interface TailoredScriptResult {
  title: string;
  body: string;
  notes: string;
}
