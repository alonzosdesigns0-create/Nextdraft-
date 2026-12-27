import { parseExperienceBlocks } from '../lib/storage';
import { ClientDocument, DocMode, DocTheme } from '../types';

interface DocumentPreviewProps {
  doc: ClientDocument;
  docMode: DocMode;
  docTheme: DocTheme;
  showWatermark: boolean;
}

export function DocumentPreview({
  doc,
  docMode,
  docTheme,
  showWatermark,
}: DocumentPreviewProps) {
  const isAts = docTheme === 'ats';
  const expBlocks = parseExperienceBlocks(doc.exp);
  const eduLines = doc.edu
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const skillsList = doc.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const clParagraphs = doc.clBody
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      id="doc-print-sheet"
      className={`bg-white rounded-xl border border-slate-200 shadow-[0_14px_38px_-20px_rgba(11,31,54,0.22)] p-8 sm:p-11 relative overflow-hidden min-h-[760px] ${
        isAts ? 'font-sans text-slate-900' : 'text-navy'
      }`}
    >
      {showWatermark && (
        <div className="preview-watermark-overlay" aria-label="Unpaid preview watermark">
          <div className="preview-watermark-stamp">NextDraft Preview · Unpaid</div>
        </div>
      )}

      {/* Header */}
      <div
        className={`relative z-10 pb-4 mb-5 ${
          isAts
            ? 'border-b border-slate-400'
            : 'border-b-2 border-navy'
        }`}
      >
        <h1
          className={`font-display text-[28px] sm:text-[32px] font-extrabold tracking-tight leading-tight ${
            isAts ? 'text-slate-950' : 'text-navy'
          }`}
        >
          {doc.name || 'Client Full Name'}
        </h1>
        {(doc.title || !doc.name) && (
          <div
            className={`text-sm font-semibold mt-1 tracking-wide ${
              isAts ? 'text-slate-700' : 'text-tealbrand-dark'
            }`}
          >
            {doc.title || 'Target Job Title'}
          </div>
        )}
        <div className="text-xs text-slate-600 mt-2 leading-relaxed tabular-nums">
          {doc.contact || 'Phone · Email · City, Country'}
        </div>
        {!isAts && (
          <div className="gold-hairline mt-3 -mb-4 opacity-70" aria-hidden="true" />
        )}
      </div>

      {/* CV / Resume Body */}
      {docMode === 'cv' ? (
        <div className="relative z-10 space-y-5 text-[13px] leading-relaxed">
          {doc.summary.trim() && (
            <section>
              <h2
                className={`font-display text-xs font-bold tracking-[0.12em] uppercase pb-1 mb-2 border-b ${
                  isAts
                    ? 'text-slate-900 border-slate-300'
                    : 'text-navy border-gold/60'
                }`}
              >
                Professional Summary
              </h2>
              <p className="text-slate-700 whitespace-pre-line">{doc.summary}</p>
            </section>
          )}

          {expBlocks.length > 0 && (
            <section>
              <h2
                className={`font-display text-xs font-bold tracking-[0.12em] uppercase pb-1 mb-3 border-b ${
                  isAts
                    ? 'text-slate-900 border-slate-300'
                    : 'text-navy border-gold/60'
                }`}
              >
                Experience
              </h2>
              <div className="space-y-4">
                {expBlocks.map((block, idx) => (
                  <div key={`${block.header}-${idx}`} className="break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-semibold text-[13.5px] text-slate-900">
                        {block.role}
                        {block.company && (
                          <span className="font-normal text-slate-600">
                            {' '}
                            · {block.company}
                          </span>
                        )}
                      </div>
                      {block.dates && (
                        <div className="text-xs font-medium text-slate-500 tabular-nums shrink-0">
                          {block.dates}
                        </div>
                      )}
                    </div>
                    {block.bullets.length > 0 && (
                      <ul className="mt-1.5 space-y-1 pl-4 list-disc marker:text-slate-400 text-slate-700">
                        {block.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {eduLines.length > 0 && (
            <section className="break-inside-avoid">
              <h2
                className={`font-display text-xs font-bold tracking-[0.12em] uppercase pb-1 mb-2 border-b ${
                  isAts
                    ? 'text-slate-900 border-slate-300'
                    : 'text-navy border-gold/60'
                }`}
              >
                Education &amp; Certifications
              </h2>
              <ul className="space-y-1 text-slate-700">
                {eduLines.map((line, idx) => (
                  <li key={idx} className="tabular-nums">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {skillsList.length > 0 && (
            <section className="break-inside-avoid">
              <h2
                className={`font-display text-xs font-bold tracking-[0.12em] uppercase pb-1 mb-2 border-b ${
                  isAts
                    ? 'text-slate-900 border-slate-300'
                    : 'text-navy border-gold/60'
                }`}
              >
                Core Skills
              </h2>
              {isAts ? (
                <p className="text-slate-700">{skillsList.join(' · ')}</p>
              ) : (
                <div className="flex flex-wrap gap-x-2.5 gap-y-1.5 text-[12.5px] text-slate-800">
                  {skillsList.map((skill, idx) => (
                    <span key={idx} className="whitespace-nowrap">
                      {skill}
                      {idx < skillsList.length - 1 && (
                        <span className="ml-2.5 text-gold" aria-hidden="true">
                          ·
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {!doc.summary.trim() && expBlocks.length === 0 && eduLines.length === 0 && skillsList.length === 0 && (
            <div className="py-16 text-center text-sm text-slate-400">
              Fill in the editor fields or paste raw client notes inside the AI Intake tab to generate a clean, fact-verified CV.
            </div>
          )}
        </div>
      ) : (
        /* Cover Letter Body */
        <div className="relative z-10 text-[13.5px] leading-[1.7] text-slate-700 space-y-5">
          <div className="text-xs text-slate-500 space-y-0.5 tabular-nums">
            <div>{doc.clDate || 'Date'}</div>
            <div className="pt-2 font-semibold text-slate-900">
              {doc.clRecipient || 'Hiring Manager'}
            </div>
            {doc.clCompany && <div>{doc.clCompany}</div>}
          </div>

          <div className="font-semibold text-slate-900">
            Dear {doc.clRecipient || 'Hiring Manager'},
          </div>

          {clParagraphs.length > 0 ? (
            <div className="space-y-4">
              {clParagraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          ) : (
            <p className="text-slate-400 italic py-8">
              Write your cover letter body on the left or run AI Rewrite to draft a grounded, role-tailored letter from this client’s verified CV facts.
            </p>
          )}

          <div className="pt-4">
            <div>Sincerely,</div>
            <div className="font-display font-bold text-navy mt-3 text-[15px]">
              {doc.name || 'Client Full Name'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
