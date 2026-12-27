import {
  AuditAnalysisResult,
  ClientDocument,
  DocMode,
  IntakeAnalysisResult,
  PolishResult,
  TailoredScriptResult,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

export function runIntakeAnalysis(payload: {
  rawText?: string;
  targetRole?: string;
  attachment?: { mimeType: string; dataBase64: string; fileName?: string };
}): Promise<IntakeAnalysisResult> {
  return postJson<IntakeAnalysisResult>('/api/analyze/intake', payload);
}

export function runLinkedInImport(url: string): Promise<IntakeAnalysisResult> {
  return postJson<IntakeAnalysisResult>('/api/analyze/linkedin', { url });
}

export function runDocumentAudit(payload: {
  docMode: DocMode;
  rawSource?: string;
  targetJob?: string;
  document: Pick<
    ClientDocument,
    'name' | 'title' | 'contact' | 'summary' | 'exp' | 'edu' | 'skills' | 'clCompany' | 'clRecipient' | 'clBody'
  >;
}): Promise<AuditAnalysisResult> {
  return postJson<AuditAnalysisResult>('/api/analyze/audit', payload);
}

export function runDocumentPolish(payload: {
  mode: 'cv_summary' | 'cv_experience' | 'cover_letter' | 'linkedin';
  targetTitle?: string;
  targetJob?: string;
  rawSource?: string;
  currentText: string;
  clientName?: string;
  company?: string;
  recipient?: string;
}): Promise<PolishResult> {
  return postJson<PolishResult>('/api/analyze/polish', payload);
}

export function runScriptTailor(payload: {
  scriptType: string;
  region: string;
  industry: string;
  tone: string;
  priceLine: string;
  bundleLine: string;
  spots: number;
  whatsapp: string;
  paymentDetails: string;
}): Promise<TailoredScriptResult> {
  return postJson<TailoredScriptResult>('/api/analyze/script', payload);
}
