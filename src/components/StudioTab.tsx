import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSearch,
  FileUp,
  Link2,
  Loader2,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  runDocumentAudit,
  runDocumentPolish,
  runIntakeAnalysis,
  runLinkedInImport,
} from '../lib/api';
import {
  AuditAnalysisResult,
  ClientDocument,
  DocMode,
  DocTheme,
  IntakeAnalysisResult,
  PolishResult,
} from '../types';
import { DocumentPreview } from './DocumentPreview';

interface StudioTabProps {
  documents: Record<string, ClientDocument>;
  activeDocId: string;
  docTheme: DocTheme;
  onSelectDoc: (id: string) => void;
  onUpdateDoc: (id: string, patch: Partial<ClientDocument>) => void;
  onCreateBlankDoc: () => void;
  onLoadSampleDoc: () => void;
  onDeleteDoc: (id: string) => void;
  onChangeTheme: (theme: DocTheme) => void;
  onNotify: (msg: string) => void;
}

type StudioSubTab = 'edit' | 'intake' | 'audit' | 'rewrite';
type PolishTarget = 'cv_summary' | 'cv_experience' | 'cover_letter' | 'linkedin';

export function StudioTab({
  documents,
  activeDocId,
  docTheme,
  onSelectDoc,
  onUpdateDoc,
  onCreateBlankDoc,
  onLoadSampleDoc,
  onDeleteDoc,
  onChangeTheme,
  onNotify,
}: StudioTabProps) {
  const doc = documents[activeDocId] || Object.values(documents)[0];
  const docList = useMemo(() => Object.values(documents), [documents]);

  const [docMode, setDocMode] = useState<DocMode>('cv');
  const [viewLinkedIn, setViewLinkedIn] = useState(false);
  const [subTab, setSubTab] = useState<StudioSubTab>('edit');
  const [showWatermark, setShowWatermark] = useState(true);

  // Multimodal Intake state
  const [intakeFile, setIntakeFile] = useState<{
    name: string;
    mimeType: string;
    dataBase64: string;
    sizeKb: number;
  } | null>(null);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeResult, setIntakeResult] = useState<IntakeAnalysisResult | null>(null);
  const [linkedInUrl, setLinkedInUrl] = useState('');
  const [linkedInLoading, setLinkedInLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fact & ATS Audit state
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<AuditAnalysisResult | null>(null);

  // Fact-Safe Rewrite state
  const [polishTarget, setPolishTarget] = useState<PolishTarget>('cv_experience');
  const [polishLoading, setPolishLoading] = useState(false);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [polishResult, setPolishResult] = useState<PolishResult | null>(null);

  if (!doc) return null;

  const updateField = <K extends keyof ClientDocument>(field: K, value: ClientDocument[K]) => {
    const patch: Partial<ClientDocument> = {
      [field]: value,
      updatedAt: new Date().toISOString(),
    };
    if (field === 'name' && typeof value === 'string') {
      patch.label = value.trim() || 'Untitled Draft';
    }
    onUpdateDoc(doc.id, patch);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setIntakeError('File exceeds 12 MB. Please upload a smaller PDF, image, or audio note.');
      return;
    }
    setIntakeError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setIntakeFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64: base64,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    };
    reader.onerror = () => {
      setIntakeError('Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleRunIntake = async () => {
    if (!doc.rawSource.trim() && !intakeFile) {
      setIntakeError('Paste client notes, an old CV, or attach a PDF / image / voice note first.');
      return;
    }
    setIntakeLoading(true);
    setIntakeError(null);
    try {
      const result = await runIntakeAnalysis({
        rawText: doc.rawSource,
        targetRole: doc.title,
        attachment: intakeFile
          ? {
              mimeType: intakeFile.mimeType,
              dataBase64: intakeFile.dataBase64,
              fileName: intakeFile.name,
            }
          : undefined,
      });
      setIntakeResult(result);
      onNotify('Intake extraction complete. Review extracted facts before applying.');
    } catch (err) {
      setIntakeError(err instanceof Error ? err.message : 'Intake analysis failed.');
    } finally {
      setIntakeLoading(false);
    }
  };

  const handleImportLinkedIn = async () => {
    const trimmed = linkedInUrl.trim();
    if (!trimmed) {
      setIntakeError('Paste a personal LinkedIn profile URL (e.g., https://www.linkedin.com/in/username).');
      return;
    }
    setLinkedInLoading(true);
    setIntakeError(null);
    try {
      const result = await runLinkedInImport(trimmed);
      setIntakeResult(result);
      const meta = result.linkedInMeta;
      if (meta?.compiledSourceText) {
        const merged = doc.rawSource.trim()
          ? `${doc.rawSource.trim()}\n\n--- Imported from ${meta.canonicalUrl} ---\n${meta.compiledSourceText}`
          : meta.compiledSourceText;
        updateField('rawSource', merged);
      }
      if (meta?.accessStatus === 'full') {
        onNotify('Public LinkedIn profile imported. Review before applying.');
      } else if (meta?.accessStatus === 'partial') {
        onNotify('Partial public profile imported. Check missing details below.');
      } else {
        onNotify('LinkedIn restricted direct access. Use Save to PDF if needed.');
      }
    } catch (err) {
      setIntakeError(err instanceof Error ? err.message : 'LinkedIn import failed.');
    } finally {
      setLinkedInLoading(false);
    }
  };

  const handleApplyIntake = (mode: 'fill_blanks' | 'replace_all') => {
    if (!intakeResult) return;
    const ex = intakeResult.extracted;
    const patch: Partial<ClientDocument> = { updatedAt: new Date().toISOString() };
    const fields: Array<keyof typeof ex> = [
      'name',
      'title',
      'contact',
      'summary',
      'exp',
      'edu',
      'skills',
      'clCompany',
      'clRecipient',
      'linkedInHeadline',
      'linkedInAbout',
    ];
    for (const f of fields) {
      const incoming = (ex[f] || '').trim();
      const current = (doc[f] || '').trim();
      if (mode === 'replace_all' && incoming) {
        patch[f] = incoming;
      } else if (mode === 'fill_blanks' && !current && incoming) {
        patch[f] = incoming;
      }
    }
    if (patch.name) {
      patch.label = patch.name;
    }
    onUpdateDoc(doc.id, patch);
    setSubTab('edit');
    onNotify(mode === 'replace_all' ? 'Applied all extracted fields to draft.' : 'Filled blank fields from extracted facts.');
  };

  const handleRunAudit = async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const result = await runDocumentAudit({
        docMode,
        rawSource: doc.rawSource,
        targetJob: doc.targetJob,
        document: {
          name: doc.name,
          title: doc.title,
          contact: doc.contact,
          summary: doc.summary,
          exp: doc.exp,
          edu: doc.edu,
          skills: doc.skills,
          clCompany: doc.clCompany,
          clRecipient: doc.clRecipient,
          clBody: doc.clBody,
        },
      });
      setAuditResult(result);
      onNotify('Fact verification and ATS audit completed.');
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Audit failed.');
    } finally {
      setAuditLoading(false);
    }
  };

  const getCurrentPolishSource = (target: PolishTarget): string => {
    if (target === 'cv_summary') return doc.summary || `${doc.title}\n${doc.exp}`;
    if (target === 'cv_experience') return doc.exp || doc.rawSource;
    if (target === 'cover_letter') return doc.clBody || `${doc.summary}\n\n${doc.exp}`;
    return [doc.summary, doc.exp, doc.skills].filter(Boolean).join('\n\n') || doc.rawSource;
  };

  const handleRunPolish = async (overrideTarget?: PolishTarget) => {
    const target = overrideTarget || polishTarget;
    if (overrideTarget) setPolishTarget(overrideTarget);
    const currentText = getCurrentPolishSource(target).trim();
    if (!currentText) {
      setPolishError('Add source text or CV details before running AI Rewrite.');
      setSubTab('rewrite');
      return;
    }
    setPolishLoading(true);
    setPolishError(null);
    setSubTab('rewrite');
    try {
      const result = await runDocumentPolish({
        mode: target,
        targetTitle: doc.title,
        targetJob: doc.targetJob,
        rawSource: doc.rawSource,
        currentText,
        clientName: doc.name,
        company: doc.clCompany,
        recipient: doc.clRecipient,
      });
      setPolishResult(result);
      onNotify('Fact-safe rewrite ready for review.');
    } catch (err) {
      setPolishError(err instanceof Error ? err.message : 'Rewrite failed.');
    } finally {
      setPolishLoading(false);
    }
  };

  const handleApplyPolish = () => {
    if (!polishResult) return;
    if (polishResult.mode === 'cv_summary') {
      updateField('summary', polishResult.polishedText);
      setDocMode('cv');
      setViewLinkedIn(false);
    } else if (polishResult.mode === 'cv_experience') {
      updateField('exp', polishResult.polishedText);
      setDocMode('cv');
      setViewLinkedIn(false);
    } else if (polishResult.mode === 'cover_letter') {
      updateField('clBody', polishResult.polishedText);
      setDocMode('cover');
      setViewLinkedIn(false);
    } else if (polishResult.mode === 'linkedin') {
      onUpdateDoc(doc.id, {
        linkedInHeadline: polishResult.linkedInHeadline || doc.linkedInHeadline,
        linkedInAbout: polishResult.linkedInAbout || polishResult.polishedText,
        updatedAt: new Date().toISOString(),
      });
      setViewLinkedIn(true);
    }
    onNotify('Applied verified rewrite to the active document.');
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(label);
    } catch {
      onNotify('Unable to copy automatically.');
    }
  };

  const handlePrint = () => {
    const prevTitle = document.title;
    const safeName = (doc.name || 'Client').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
    const kind = docMode === 'cv' ? 'CV' : 'Cover_Letter';
    const wm = showWatermark ? '_PREVIEW' : '';
    document.title = `NextDraft_${safeName}_${kind}${wm}`;
    if (showWatermark) {
      onNotify('Printing watermarked preview. Uncheck Unpaid Watermark for the final paid PDF.');
    }
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  const savedLabel = useMemo(() => {
    const d = new Date(doc.updatedAt);
    if (Number.isNaN(d.getTime())) return 'Auto-saved';
    return `Saved ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }, [doc.updatedAt]);

  return (
    <div className="space-y-5 panel-reveal">
      {/* Studio Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Client Switcher + Mode */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select active client draft"
              value={doc.id}
              onChange={(e) => {
                onSelectDoc(e.target.value);
                setAuditResult(null);
                setIntakeResult(null);
                setPolishResult(null);
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-navy max-w-[220px] truncate"
            >
              {docList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label || d.name || 'Untitled Draft'}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setDocMode('cv');
                  setViewLinkedIn(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  !viewLinkedIn && docMode === 'cv'
                    ? 'bg-navy text-white'
                    : 'text-slate-600 hover:text-navy'
                }`}
              >
                CV / Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  setDocMode('cover');
                  setViewLinkedIn(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  !viewLinkedIn && docMode === 'cover'
                    ? 'bg-navy text-white'
                    : 'text-slate-600 hover:text-navy'
                }`}
              >
                Cover Letter
              </button>
              <button
                type="button"
                onClick={() => setViewLinkedIn(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewLinkedIn
                    ? 'bg-navy text-white'
                    : 'text-slate-600 hover:text-navy'
                }`}
              >
                LinkedIn
              </button>
            </div>

            <select
              aria-label="Document template style"
              value={docTheme}
              onChange={(e) => onChangeTheme(e.target.value as DocTheme)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-navy"
            >
              <option value="crest">NextDraft Crest</option>
              <option value="ats">Minimal ATS</option>
            </select>
          </div>

          {/* Right controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gold-soft border border-gold/50 text-xs font-semibold text-navy cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => setShowWatermark(e.target.checked)}
                className="accent-tealbrand"
              />
              Unpaid Watermark
            </label>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Save / Print PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-2 tabular-nums">
            <Check className="w-3.5 h-3.5 text-tealbrand" />
            <span>Isolated client draft</span>
            <span aria-hidden="true">·</span>
            <span>{savedLabel}</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onLoadSampleDoc}
              className="font-medium text-navy hover:underline cursor-pointer"
            >
              Load Sample
            </button>
            <button
              type="button"
              onClick={onCreateBlankDoc}
              className="font-medium text-tealbrand-dark hover:underline cursor-pointer"
            >
              New Blank Client
            </button>
            {docList.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteDoc(doc.id)}
                className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Delete Draft
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Panel: Editor + AI Tools */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden no-print">
          {/* Sub-Tab Bar */}
          <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50">
            {(
              [
                { id: 'edit', label: 'Edit' },
                { id: 'intake', label: 'AI Intake' },
                { id: 'audit', label: 'Fact Audit' },
                { id: 'rewrite', label: 'AI Rewrite' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`py-2.5 px-2 text-xs font-semibold transition-colors whitespace-nowrap border-b-2 cursor-pointer ${
                  subTab === t.id
                    ? 'border-tealbrand text-navy bg-white'
                    : 'border-transparent text-slate-600 hover:text-navy'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-4">
            {/* SUB-TAB 1: EDIT */}
            {subTab === 'edit' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Client Full Name
                  </label>
                  <input
                    type="text"
                    value={doc.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g., Devon Campbell"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Target Job Title
                  </label>
                  <input
                    type="text"
                    value={doc.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="e.g., Customer Operations Specialist"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Contact Line (Phone · Email · Location)
                  </label>
                  <input
                    type="text"
                    value={doc.contact}
                    onChange={(e) => updateField('contact', e.target.value)}
                    placeholder="+1 (868) 555-0148 · name@email.com · Port of Spain, T&T"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                  />
                </div>

                {viewLinkedIn ? (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          LinkedIn Headline
                        </label>
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {doc.linkedInHeadline.length}/220
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={220}
                        value={doc.linkedInHeadline}
                        onChange={(e) => updateField('linkedInHeadline', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          LinkedIn About Section
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRunPolish('linkedin')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Generate from CV
                        </button>
                      </div>
                      <textarea
                        rows={9}
                        value={doc.linkedInAbout}
                        onChange={(e) => updateField('linkedInAbout', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                  </div>
                ) : docMode === 'cv' ? (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          Professional Summary
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRunPolish('cv_summary')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Polish
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={doc.summary}
                        onChange={(e) => updateField('summary', e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          Experience
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRunPolish('cv_experience')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Polish Bullets
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 mb-1.5">
                        Format: Role | Company | Dates, followed by &quot;- &quot; bullets. Blank line between roles.
                      </p>
                      <textarea
                        rows={8}
                        value={doc.exp}
                        onChange={(e) => updateField('exp', e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Education &amp; Certifications
                      </label>
                      <textarea
                        rows={3}
                        value={doc.edu}
                        onChange={(e) => updateField('edu', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Core Skills (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={doc.skills}
                        onChange={(e) => updateField('skills', e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Date
                        </label>
                        <input
                          type="text"
                          value={doc.clDate}
                          onChange={(e) => updateField('clDate', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Hiring Manager
                        </label>
                        <input
                          type="text"
                          value={doc.clRecipient}
                          onChange={(e) => updateField('clRecipient', e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Company Name &amp; Location
                      </label>
                      <input
                        type="text"
                        value={doc.clCompany}
                        onChange={(e) => updateField('clCompany', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          Cover Letter Body
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRunPolish('cover_letter')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Draft / Polish
                        </button>
                      </div>
                      <textarea
                        rows={11}
                        value={doc.clBody}
                        onChange={(e) => updateField('clBody', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 2: AI MULTIMODAL INTAKE */}
            {subTab === 'intake' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-navy">
                    Multimodal source intake
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Import public data from a LinkedIn URL, attach a PDF / photo / voice note (max 12 MB), or paste raw client notes. Facts are extracted verbatim without inventing metrics or dates.
                  </p>
                </div>

                {/* LinkedIn Profile URL Import */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                  <label
                    htmlFor="linkedin-import-url"
                    className="flex items-center gap-1.5 text-xs font-semibold text-navy"
                  >
                    <Link2 className="w-3.5 h-3.5 text-tealbrand-dark" />
                    Import from LinkedIn profile URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="linkedin-import-url"
                      type="url"
                      value={linkedInUrl}
                      onChange={(e) => setLinkedInUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleImportLinkedIn();
                        }
                      }}
                      placeholder="https://www.linkedin.com/in/username"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={linkedInLoading || intakeLoading}
                      onClick={handleImportLinkedIn}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-navy hover:bg-navy-light disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {linkedInLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Importing…
                        </>
                      ) : (
                        'Import URL'
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Reads publicly indexed profile details only. For private sections behind a login wall, export on LinkedIn via More → Save to PDF and attach below.
                  </p>
                </div>

                {/* File drop trigger */}
                <div className="border border-dashed border-slate-300 rounded-lg p-4 bg-slate-50/70 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileUp className="w-4 h-4 text-tealbrand-dark shrink-0" />
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {intakeFile
                          ? `${intakeFile.name} (${intakeFile.sizeKb} KB)`
                          : 'Attach old CV PDF, image, or voice note'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {intakeFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setIntakeFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="text-xs text-rose-600 font-medium hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        Choose File
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Ground-truth client notes / raw text
                  </label>
                  <textarea
                    rows={7}
                    value={doc.rawSource}
                    onChange={(e) => updateField('rawSource', e.target.value)}
                    placeholder="Paste WhatsApp messages, messy old resume text, or a voice-note transcript here. This is also saved as the ground-truth baseline for Fact Audit."
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                  />
                </div>

                <button
                  type="button"
                  disabled={intakeLoading || linkedInLoading}
                  onClick={handleRunIntake}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-tealbrand hover:bg-tealbrand-dark disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {intakeLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing client data…
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Extract Verified Facts
                    </>
                  )}
                </button>

                {intakeError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{intakeError}</span>
                  </div>
                )}

                {intakeResult && (
                  <div className="space-y-4 pt-3 border-t border-slate-200">
                    {intakeResult.linkedInMeta && (
                      <div
                        className={`p-3 rounded-lg border text-xs space-y-1 ${
                          intakeResult.linkedInMeta.accessStatus === 'full'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : intakeResult.linkedInMeta.accessStatus === 'partial'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          {intakeResult.linkedInMeta.accessStatus === 'full' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {intakeResult.linkedInMeta.accessStatus === 'full'
                            ? 'Public LinkedIn profile extracted'
                            : intakeResult.linkedInMeta.accessStatus === 'partial'
                              ? 'Partial public profile extracted (some sections hidden by LinkedIn)'
                              : 'LinkedIn blocked direct access to full profile details'}
                        </div>
                        <div className="text-[11px] opacity-90 break-all">
                          {intakeResult.linkedInMeta.canonicalUrl}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-navy">
                        Extracted ({intakeResult.detectedLanguage || 'English'})
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApplyIntake('fill_blanks')}
                          className="px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-navy hover:bg-slate-50 cursor-pointer"
                        >
                          Fill Blanks
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyIntake('replace_all')}
                          className="px-2.5 py-1.5 rounded-md bg-navy text-white text-xs font-semibold hover:bg-navy-light cursor-pointer"
                        >
                          Replace All Fields
                        </button>
                      </div>
                    </div>

                    {intakeResult.evidenceNotes.length > 0 && (
                      <div className="text-xs text-slate-600 space-y-1">
                        <div className="font-semibold text-navy">Parsed summary</div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {intakeResult.evidenceNotes.map((n, i) => (
                            <li key={i}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {intakeResult.missingFields.length > 0 && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5 text-xs">
                        <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Missing details (not guessed)
                        </div>
                        <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
                          {intakeResult.missingFields.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {intakeResult.unverifiedOrAmbiguous.length > 0 && (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <div className="font-semibold text-navy">
                          Ambiguities to confirm with client
                        </div>
                        {intakeResult.unverifiedOrAmbiguous.map((u, i) => (
                          <div key={i} className="space-y-0.5 border-b border-slate-200/70 pb-2 last:border-0 last:pb-0">
                            <div className="font-medium text-slate-900">{u.item}</div>
                            {u.quote && (
                              <div className="font-mono text-[11px] text-slate-500">
                                &ldquo;{u.quote}&rdquo;
                              </div>
                            )}
                            <div className="text-slate-600">{u.reason}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {intakeResult.linkedInMeta?.sources && intakeResult.linkedInMeta.sources.length > 0 && (
                      <div className="text-xs space-y-1.5 pt-1 border-t border-slate-100">
                        <div className="font-semibold text-navy">Grounded web sources</div>
                        <ul className="space-y-1">
                          {intakeResult.linkedInMeta.sources.map((src, i) => (
                            <li key={`${src.url}-${i}`}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-tealbrand-dark hover:underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span>{src.title || src.url}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 3: FACT-INTEGRITY & ATS AUDIT */}
            {subTab === 'audit' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-navy">
                    Fact-integrity &amp; ATS audit
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Cross-checks every claim against the client’s raw source notes and checks objective ATS requirements. Paste a job description below to surface real keyword gaps.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Target job posting (optional, for keyword match)
                  </label>
                  <textarea
                    rows={5}
                    value={doc.targetJob}
                    onChange={(e) => updateField('targetJob', e.target.value)}
                    placeholder="Paste the job posting text here to compare exact required skills and responsibilities..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none leading-relaxed"
                  />
                </div>

                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                  <span>
                    Ground-truth notes:{' '}
                    <strong className={doc.rawSource.trim() ? 'text-tealbrand-dark' : 'text-amber-700'}>
                      {doc.rawSource.trim() ? 'Attached' : 'Not added yet'}
                    </strong>
                  </span>
                  {!doc.rawSource.trim() && (
                    <button
                      type="button"
                      onClick={() => setSubTab('intake')}
                      className="text-tealbrand-dark font-semibold hover:underline cursor-pointer"
                    >
                      Add raw notes
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={auditLoading}
                  onClick={handleRunAudit}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-navy hover:bg-navy-light disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {auditLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying facts &amp; ATS checks…
                    </>
                  ) : (
                    <>
                      <FileSearch className="w-4 h-4" />
                      Run Fact &amp; ATS Audit
                    </>
                  )}
                </button>

                {auditError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{auditError}</span>
                  </div>
                )}

                {auditResult && (
                  <div className="space-y-4 pt-3 border-t border-slate-200">
                    {/* Verdict Header */}
                    <div
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        auditResult.factCheckStatus === 'verified'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : auditResult.factCheckStatus === 'warnings'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {auditResult.factCheckStatus === 'verified' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        {auditResult.factCheckStatus === 'verified'
                          ? 'All checked claims verified'
                          : auditResult.factCheckStatus === 'warnings'
                            ? 'Minor warnings found'
                            : 'Unverified claims flagged'}
                      </div>
                      <p className="leading-relaxed">{auditResult.executiveSummary}</p>
                    </div>

                    {/* Fact Issues */}
                    {auditResult.factIssues.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-navy">
                          Claim &amp; wording findings ({auditResult.factIssues.length})
                        </div>
                        {auditResult.factIssues.map((issue, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-semibold ${
                                  issue.severity === 'critical'
                                    ? 'text-rose-700'
                                    : issue.severity === 'warning'
                                      ? 'text-amber-700'
                                      : 'text-slate-700'
                                }`}
                              >
                                {issue.severity === 'critical'
                                  ? 'Critical · Unverified'
                                  : issue.severity === 'warning'
                                    ? 'Warning'
                                    : 'Note'}
                              </span>
                            </div>
                            <div className="font-medium text-slate-900">{issue.claim}</div>
                            <div className="text-slate-500">
                              Source: {issue.sourceEvidence}
                            </div>
                            <div className="text-navy font-medium">
                              Fix: {issue.recommendation}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Binary ATS Checklist */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-navy">
                        Objective ATS checklist
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                        {auditResult.atsChecklist.map((item, idx) => (
                          <div key={idx} className="p-2.5 bg-white flex items-start gap-2.5 text-xs">
                            {item.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className="font-semibold text-slate-900">{item.check}</div>
                              <div className="text-slate-500 mt-0.5">{item.detail}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Keyword Analysis */}
                    {auditResult.keywordAnalysis.hasTargetJob && (
                      <div className="space-y-2.5 pt-1">
                        <div className="text-xs font-semibold text-navy">
                          Target job keyword comparison
                        </div>
                        <div className="text-xs space-y-1.5">
                          <div>
                            <span className="font-semibold text-emerald-700">Matched: </span>
                            <span className="text-slate-700">
                              {auditResult.keywordAnalysis.matched.length > 0
                                ? auditResult.keywordAnalysis.matched.join(' · ')
                                : 'None matched verbatim yet'}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-amber-700">Missing: </span>
                            <span className="text-slate-700">
                              {auditResult.keywordAnalysis.missing.length > 0
                                ? auditResult.keywordAnalysis.missing.join(' · ')
                                : 'No critical gaps detected'}
                            </span>
                          </div>
                        </div>
                        {auditResult.keywordAnalysis.suggestedPlacements.length > 0 && (
                          <div className="space-y-1.5">
                            {auditResult.keywordAnalysis.suggestedPlacements.map((s, i) => (
                              <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                                <span className="font-semibold text-navy">{s.keyword}</span>
                                <span className="text-slate-500"> → {s.where}</span>
                                <p className="text-slate-600 mt-0.5">{s.truthfulNote}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 4: FACT-SAFE REWRITE */}
            {subTab === 'rewrite' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-navy">
                    Fact-safe AI rewrite
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Sharpens phrasing and ATS clarity using only verified facts. Review the before/after diff and follow-up questions before applying.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Section to rewrite
                  </label>
                  <select
                    value={polishTarget}
                    onChange={(e) => setPolishTarget(e.target.value as PolishTarget)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
                  >
                    <option value="cv_summary">CV Professional Summary</option>
                    <option value="cv_experience">CV Experience Bullets</option>
                    <option value="cover_letter">Matching Cover Letter Body</option>
                    <option value="linkedin">LinkedIn Headline &amp; About</option>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={polishLoading}
                  onClick={() => handleRunPolish()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-tealbrand hover:bg-tealbrand-dark disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {polishLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Rewriting with fact-lock…
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate Verified Rewrite
                    </>
                  )}
                </button>

                {polishError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{polishError}</span>
                  </div>
                )}

                {polishResult && (
                  <div className="space-y-4 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-navy">
                        Proposed draft ready
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPolishResult(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Discard
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyPolish}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-navy hover:bg-navy-light text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Apply to Draft
                        </button>
                      </div>
                    </div>

                    {polishResult.mode === 'linkedin' && polishResult.linkedInHeadline && (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <div className="font-semibold text-navy">Headline</div>
                        <p className="text-slate-800">{polishResult.linkedInHeadline}</p>
                      </div>
                    )}

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="font-semibold text-navy">
                        {polishResult.mode === 'linkedin' ? 'About Section' : 'Rewritten Copy'}
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-slate-800 leading-relaxed">
                        {polishResult.mode === 'linkedin'
                          ? polishResult.linkedInAbout || polishResult.polishedText
                          : polishResult.polishedText}
                      </pre>
                    </div>

                    {polishResult.changesMade.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-navy">
                          Key edits explained ({polishResult.changesMade.length})
                        </div>
                        {polishResult.changesMade.map((c, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg border border-slate-200 text-xs space-y-1">
                            {c.before && (
                              <div className="text-slate-400 line-through">{c.before}</div>
                            )}
                            <div className="text-slate-900 font-medium">{c.after}</div>
                            <div className="text-[11px] text-tealbrand-dark">{c.rationale}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {polishResult.preservedFacts.length > 0 && (
                      <div className="text-xs space-y-1">
                        <div className="font-semibold text-navy">Preserved verified facts</div>
                        <p className="text-slate-600 leading-relaxed">
                          {polishResult.preservedFacts.join(' · ')}
                        </p>
                      </div>
                    )}

                    {polishResult.followUpQuestions.length > 0 && (
                      <div className="p-3 rounded-lg bg-gold-soft border border-gold/50 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-navy">
                            Ask client on WhatsApp
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                `Quick questions to make your CV even stronger:\n${polishResult.followUpQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`,
                                'Follow-up questions copied!'
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            Copy Questions
                          </button>
                        </div>
                        <ul className="list-disc pl-4 text-slate-700 space-y-1">
                          {polishResult.followUpQuestions.map((q, i) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Live Document Sheet or LinkedIn Preview */}
        <div id="print-root-wrapper" className="lg:col-span-7">
          {viewLinkedIn ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-10 space-y-6 no-print">
              <div className="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy">
                    {doc.name || 'Client Full Name'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    LinkedIn Profile Pack · Included in 12-Hr Express Rush
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      `Headline:\n${doc.linkedInHeadline}\n\nAbout:\n${doc.linkedInAbout}`,
                      'LinkedIn pack copied to clipboard!'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Pack
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-tealbrand-dark">
                    Headline
                  </h3>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {doc.linkedInHeadline.length} / 220 chars
                  </span>
                </div>
                <p className="text-base font-semibold text-navy leading-snug">
                  {doc.linkedInHeadline || 'No headline generated yet. Use AI Rewrite → LinkedIn Headline & About.'}
                </p>
              </div>

              <div className="space-y-2 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-tealbrand-dark">
                  About Section
                </h3>
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {doc.linkedInAbout || 'Generate or write a crisp two-paragraph About section grounded in the client’s verified CV facts.'}
                </p>
              </div>
            </div>
          ) : (
            <DocumentPreview
              doc={doc}
              docMode={docMode}
              docTheme={docTheme}
              showWatermark={showWatermark}
            />
          )}
        </div>
      </div>
    </div>
  );
}
