import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { runScriptTailor } from '../lib/api';
import {
  CURRENCY_LIST,
  DEFAULT_FX_RATES,
  formatMoney,
} from '../lib/constants';
import { StudioSettings, TailoredScriptResult } from '../types';

interface ScriptsTabProps {
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onNotify: (msg: string) => void;
}

export function ScriptsTab({
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onNotify,
}: ScriptsTabProps) {
  const [scriptType, setScriptType] = useState('Regional Facebook Group Post');
  const [region, setRegion] = useState('Trinidad & Tobago / Caribbean');
  const [industry, setIndustry] = useState('BPO, Admin & Remote Customer Support');
  const [tone, setTone] = useState('Warm, direct, trustworthy');
  const [tailorLoading, setTailorLoading] = useState(false);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [tailored, setTailored] = useState<TailoredScriptResult | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const pCv =
    settings.currency === 'USD'
      ? '$15 USD'
      : `$15 USD (~${formatMoney(15, settings.currency, settings.customRates, true)})`;
  const pBun =
    settings.currency === 'USD'
      ? '$20 USD'
      : `$20 USD (~${formatMoney(20, settings.currency, settings.customRates, true)})`;
  const pExp =
    settings.currency === 'USD'
      ? '$30 USD'
      : `$30 USD (~${formatMoney(30, settings.currency, settings.customRates, true)})`;

  const scripts = useMemo(() => {
    const wa = settings.whatsapp.replace(/[^\d]/g, '')
      ? `WhatsApp: +${settings.whatsapp.replace(/[^\d]/g, '')}`
      : 'DM / WhatsApp me';
    const pay =
      settings.paymentDetails.trim() ||
      '[add PayPal / Wise / Bank Transfer details in Settings]';
    const spots = settings.spots || 3;

    return [
      {
        title: 'Hero Hook (Bio or Ad Opener)',
        category: 'Universal',
        body: `Stop sending out a messy CV and hoping for a callback. Send NextDraft your old CV or a voice note—get a fact-checked, ATS-ready PDF in 24 hours for ${pCv}.`,
      },
      {
        title: 'Regional Facebook Group Post',
        category: 'Caribbean & Remote',
        body: `Job hunting in the Caribbean or applying for remote work? NextDraft is opening ${spots} slots for 24-Hour CV & Resume Refreshes — ${pCv} flat (or ${pBun} with a matching Cover Letter).\n\nWhat you get:\n- Clean, ATS-friendly layout\n- Fact-verified action wording & typo cleanup\n- Print-ready PDF delivered fast\n\nNo old CV? Send a voice note with your work history and we build it from scratch. Preview first—pay via PayPal, Wise, or local transfer once approved.\n\n${wa} to grab one of the ${spots} slots.`,
      },
      {
        title: 'WhatsApp Status / Instagram Story',
        category: 'Daily Queue',
        body: `Opening ${spots} spots for NextDraft 24-Hr CV Cleanups — ${pCv} (Bundle w/ Cover Letter: ${pBun}).\nSend your old CV, photo, or voice note. Watermarked preview first, settle balance once approved.\n${wa} to claim a spot.`,
      },
      {
        title: 'DM / WhatsApp Intake Reply',
        category: 'Closing',
        body: `Hey! Welcome to NextDraft — Your Next Job Starts Here.\n\nPricing:\n- CV / Resume Refresh: ${pCv} (24 hrs)\n- Interview-Ready Bundle (CV + Cover Letter): ${pBun}\n- 12-Hr Express Rush (+ LinkedIn): ${pExp}\n\nTo start, send:\n1. Your old CV (photo/PDF) or a voice note listing roles, dates, education & skills\n2. Phone, email & country\n3. The job posting or role you are targeting\n\nI'll send a watermarked preview first. Once approved, pay via ${pay} and I'll send the clean PDF right away. Want me to hold a slot?`,
      },
      {
        title: 'Preview & Payment Protection Script',
        category: 'Payment',
        body: `Here's your watermarked preview draft! Please double-check every date, job title, company name, number, and contact detail for accuracy.\n\nLet me know any edits you'd like. Once approved, you can settle the balance via ${pay}, and I'll send the unwatermarked print-ready PDF immediately.`,
      },
      {
        title: 'Follow-Up for Missing Facts',
        category: 'Accuracy Check',
        body: `Quick accuracy check before I finalize your CV draft—I never guess numbers or dates. Could you confirm:\n1. Exact start/end years for your recent roles\n2. Any real results (daily tickets, accounts managed, sales growth) you want included\n3. School / certificate completion year\n\nReply by text or quick voice note and I'll drop it straight into your preview!`,
      },
    ];
  }, [pBun, pCv, pExp, settings.paymentDetails, settings.spots, settings.whatsapp]);

  const handleCopy = async (text: string, msg = 'Script copied to clipboard.') => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(msg);
    } catch {
      onNotify('Unable to copy automatically.');
    }
  };

  const handleTailorScript = async () => {
    setTailorLoading(true);
    setTailorError(null);
    try {
      const result = await runScriptTailor({
        scriptType,
        region,
        industry,
        tone,
        priceLine: pCv,
        bundleLine: pBun,
        spots: settings.spots || 3,
        whatsapp: settings.whatsapp,
        paymentDetails: settings.paymentDetails,
      });
      setTailored(result);
      onNotify('Custom regional script generated.');
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setTailorLoading(false);
    }
  };

  const handleRateChange = (code: (typeof CURRENCY_LIST)[number], raw: string) => {
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val <= 0) return;
    onUpdateSettings({
      customRates: {
        ...settings.customRates,
        [code]: val,
      },
      ratesUpdatedAt: `Custom rates · ${new Date().toLocaleDateString()}`,
    });
  };

  const handleResetRates = () => {
    onUpdateSettings({
      customRates: {
        USD: DEFAULT_FX_RATES.USD.rate,
        TTD: DEFAULT_FX_RATES.TTD.rate,
        JMD: DEFAULT_FX_RATES.JMD.rate,
        BBD: DEFAULT_FX_RATES.BBD.rate,
        GYD: DEFAULT_FX_RATES.GYD.rate,
      },
      ratesUpdatedAt: 'Baseline reference rates',
    });
    onNotify('Reset exchange rates to regional baseline.');
  };

  const handleBackupSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportBackup(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8 panel-reveal">
      {/* Settings + Backup */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-navy">
              Business &amp; booking settings
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes sync automatically across Storefront booking messages, WhatsApp links, and Scripts.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                WhatsApp Number (digits w/ country code)
              </label>
              <input
                type="text"
                value={settings.whatsapp}
                onChange={(e) => onUpdateSettings({ whatsapp: e.target.value })}
                placeholder="e.g., 18685550199"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Daily Open Slots
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={settings.spots}
                onChange={(e) =>
                  onUpdateSettings({
                    spots: Math.max(1, parseInt(e.target.value || '3', 10) || 3),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Payment Instructions (included in Intake &amp; Preview scripts)
              </label>
              <input
                type="text"
                value={settings.paymentDetails}
                onChange={(e) => onUpdateSettings({ paymentDetails: e.target.value })}
                placeholder="e.g., PayPal: you@domain.com · Republic Bank #... · Wise @..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-navy">
                  Regional exchange rates (per 1 USD)
                </div>
                <div className="text-[11px] text-slate-500">
                  {settings.ratesUpdatedAt} — adjust anytime so client quotes match your bank or transfer rate.
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetRates}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-navy cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CURRENCY_LIST.filter((c) => c !== 'USD').map((code) => (
                <div key={code}>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    {code} ({DEFAULT_FX_RATES[code].symbol})
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.01"
                    value={settings.customRates[code]}
                    onChange={(e) => handleRateChange(code, e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 focus:border-tealbrand focus:outline-none tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Back up all orders, payments, settings, and isolated client drafts as JSON.
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json"
                onChange={handleBackupSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore JSON
              </button>
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Backup
              </button>
            </div>
          </div>
        </div>

        {/* AI Script Tailor */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-navy">
              AI script tailor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adapt outreach copy for any island, industry, or tone with your exact active pricing locked in.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Script Format
              </label>
              <select
                value={scriptType}
                onChange={(e) => setScriptType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option>Regional Facebook Group Post</option>
                <option>WhatsApp Broadcast / Status</option>
                <option>Instagram Reel Caption</option>
                <option>LinkedIn Direct Outreach</option>
                <option>Cold Follow-Up After Quote</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Target Country / Market
              </label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Industry / Job Niche
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tone
              </label>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={tailorLoading}
            onClick={handleTailorScript}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-tealbrand hover:bg-tealbrand-dark disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            {tailorLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Tailoring script…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Custom Script
              </>
            )}
          </button>

          {tailorError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{tailorError}</span>
            </div>
          )}

          {tailored && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-navy">{tailored.title}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(tailored.body, 'Custom script copied!')}
                  className="inline-flex items-center gap-1 font-semibold text-tealbrand-dark hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-slate-700 leading-relaxed">
                {tailored.body}
              </pre>
              {tailored.notes && (
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  Tip: {tailored.notes}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Ready-to-Send Script Library */}
      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold text-navy">
          Ready-to-send outreach library
        </h2>
        <div className="grid md:grid-cols-2 gap-4 items-stretch">
          {scripts.map((s) => (
            <div
              key={s.title}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium text-tealbrand-dark">
                      {s.category}
                    </div>
                    <h3 className="font-display text-base font-bold text-navy">
                      {s.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(s.body, `${s.title} copied.`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-navy whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 leading-relaxed">
                  {s.body}
                </pre>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
