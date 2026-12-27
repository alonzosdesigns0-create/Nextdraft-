import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  CURRENCY_LIST,
  DEFAULT_FX_RATES,
  formatMoney,
  PACKAGE_LIST,
  PACKAGES,
  PAYMENT_METHODS,
} from '../lib/constants';
import { CurrencyCode, PackageId, StudioSettings } from '../types';

interface StorefrontTabProps {
  settings: StudioSettings;
  openSpotsRemaining: number;
  onChangeCurrency: (code: CurrencyCode) => void;
  onOpenStudio: () => void;
  onOpenScripts: () => void;
  onLogLead: (lead: {
    client: string;
    country: string;
    pkgId: PackageId;
    targetRole: string;
    paymentMethod: string;
  }) => void;
  onNotify: (msg: string) => void;
}

const OUTCOME_STEPS = [
  {
    src: '/assets/nextdraft/step-interview.jpg',
    alt: 'Candidate smiling during a video interview',
    kicker: 'Step 01 · Get Shortlisted',
    title: 'Walk into every interview prepared and confident',
    colSpan: 'md:col-span-6',
  },
  {
    src: '/assets/nextdraft/step-remote.jpg',
    alt: 'Sunlit modern workspace overlooking tropical greenery',
    kicker: 'Step 02 · Work Anywhere',
    title: 'Target regional and international remote roles',
    colSpan: 'md:col-span-3',
  },
  {
    src: '/assets/nextdraft/step-hired.jpg',
    alt: 'Professionals shaking hands on a job offer',
    kicker: 'Step 03 · Get Hired',
    title: 'Turn verified drafts into real job offers',
    colSpan: 'md:col-span-3',
  },
];

export function StorefrontTab({
  settings,
  openSpotsRemaining,
  onChangeCurrency,
  onOpenStudio,
  onOpenScripts,
  onLogLead,
  onNotify,
}: StorefrontTabProps) {
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [pkgId, setPkgId] = useState<PackageId>('bundle');
  const [role, setRole] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeCurrency = settings.currency;
  const activePkg = PACKAGES[pkgId];

  const priceLine = useMemo(() => {
    if (activeCurrency === 'USD') return `$${activePkg.usd} USD`;
    return `$${activePkg.usd} USD (~${formatMoney(activePkg.usd, activeCurrency, settings.customRates, true)})`;
  }, [activeCurrency, activePkg.usd, settings.customRates]);

  const orderMessage = useMemo(() => {
    return [
      `Hi NextDraft! I'd like to book the ${activePkg.name} (${priceLine}).`,
      `• Name: ${name.trim() || '[Your Name]'}`,
      `• Location: ${country.trim() || '[Your Country]'}`,
      `• Target Role: ${role.trim() || '[Target Job Role]'}`,
      `• Payment: ${paymentMethod}`,
      '',
      'Ready to send my old CV or voice note!',
    ].join('\n');
  }, [activePkg.name, country, name, paymentMethod, priceLine, role]);

  const cleanWa = settings.whatsapp.replace(/[^\d]/g, '');
  const waHref = `https://wa.me/${cleanWa}?text=${encodeURIComponent(orderMessage)}`;

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(orderMessage);
      onNotify('Booking message copied to clipboard.');
    } catch {
      onNotify('Select the preview text to copy manually.');
    }
  };

  const handleBookPackage = (id: PackageId) => {
    setPkgId(id);
    const el = document.getElementById('booking-desk');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleLogLeadClick = () => {
    if (!name.trim()) {
      onNotify('Enter a client name before logging a lead.');
      document.getElementById('booking-client-name')?.focus();
      return;
    }
    onLogLead({
      client: name.trim(),
      country: country.trim() || 'Caribbean / Remote',
      pkgId,
      targetRole: role.trim(),
      paymentMethod,
    });
    setName('');
    setCountry('');
    setRole('');
  };

  return (
    <div className="space-y-12 panel-reveal">
      {/* Hero Section */}
      <section className="hero-canvas rounded-2xl p-7 sm:p-11 lg:p-14 text-white border border-navy-light/50 relative overflow-hidden">
        <div className="grid lg:grid-cols-12 gap-10 items-center relative z-10">
          <div className="lg:col-span-8 space-y-6">
            <p className="text-xs font-semibold tracking-[0.06em] text-gold-light">
              24-Hour Turnaround · Caribbean &amp; Global Remote · Verified Fact-Checked Drafting
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] max-w-2xl">
              Stop sending out a messy CV and hoping for a callback.
            </h1>
            <p className="text-slate-200 text-base sm:text-lg max-w-xl leading-relaxed">
              Send your old CV, photo, or voice note—NextDraft extracts verified facts, audits ATS readiness against your target role, and delivers a sharp PDF in 24 hours from{' '}
              <span className="font-semibold text-gold-light tabular-nums">
                {formatMoney(15, activeCurrency, settings.customRates, true)}
              </span>
              .
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#booking-desk"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-tealbrand hover:bg-tealbrand-bright text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                Book a 24-Hr Slot
              </a>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 hover:bg-white/18 border border-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Open CV Studio
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-tealbrand-glow" />
                Approve watermarked preview before paying
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Zero invented metrics or dates</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="tabular-nums font-medium text-white">
                {openSpotsRemaining === 0
                  ? 'Queue full — waitlist open'
                  : `${openSpotsRemaining} of ${settings.spots} slots open today`}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="w-56 sm:w-64 aspect-square rounded-2xl bg-white p-4 border border-gold/50 shadow-[0_24px_48px_-20px_rgba(0,0,0,0.55)] flex items-center justify-center">
              <img
                src="/assets/nextdraft/nextdraft-logo.jpg"
                alt="NextDraft official crest emblem"
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Currency & Availability Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-slate-500">
            Pricing currency · {DEFAULT_FX_RATES[activeCurrency].countryHint}
          </div>
          <div className="text-sm font-semibold text-navy tabular-nums">
            {activeCurrency === 'USD'
              ? 'Flat USD pricing across all packages'
              : `1 USD = ${settings.customRates[activeCurrency]} ${activeCurrency} · ${settings.ratesUpdatedAt}`}
          </div>
        </div>
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          role="group"
          aria-label="Select display currency"
        >
          {CURRENCY_LIST.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onChangeCurrency(code)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                activeCurrency === code
                  ? 'bg-white text-navy shadow-sm'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </section>

      {/* 3-Step Outcome Gallery */}
      <section className="space-y-5">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy tracking-tight">
            Built for regional applicants targeting better roles
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Every CV and cover letter is grounded strictly in your real work history—formatted cleanly for both human recruiters and automated ATS parsers.
          </p>
        </div>

        <div className="grid md:grid-cols-12 gap-4 items-stretch">
          {OUTCOME_STEPS.map((step) => (
            <figure
              key={step.kicker}
              className={`${step.colSpan} group relative rounded-xl overflow-hidden bg-navy border border-slate-200 min-h-[250px]`}
            >
              {!failedImages[step.src] ? (
                <img
                  src={step.src}
                  alt={step.alt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [step.src]: true }))
                  }
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full hero-canvas" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/30 to-transparent flex flex-col justify-end p-5 text-white">
                <span className="text-xs font-semibold text-gold-light">
                  {step.kicker}
                </span>
                <figcaption className="font-display text-base sm:text-lg font-bold leading-snug mt-1">
                  {step.title}
                </figcaption>
              </div>
            </figure>
          ))}
        </div>
      </section>

      {/* Flat Regional Pricing Grid */}
      <section className="space-y-6">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy tracking-tight">
            Clear, flat regional pricing
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            Preview a watermarked PDF first. Pay the final balance once every fact and layout detail is approved.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5 items-stretch">
          {PACKAGE_LIST.map((pkg) => {
            const isFeatured = Boolean(pkg.featured);
            return (
              <div
                key={pkg.id}
                className={`rounded-xl p-6 flex flex-col transition-colors ${
                  isFeatured
                    ? 'bg-navy text-white border border-gold'
                    : 'bg-white text-navy border border-slate-200'
                }`}
              >
                <div
                  className={`text-xs font-semibold ${
                    isFeatured ? 'text-gold-light' : 'text-tealbrand-dark'
                  }`}
                >
                  {pkg.tierLabel} · {pkg.turnaround}
                </div>
                <h3 className="font-display text-xl font-bold mt-1">
                  {pkg.name}
                </h3>
                <p
                  className={`text-xs mt-1 ${
                    isFeatured ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {pkg.audience}
                </p>

                <div className="mt-5 flex items-baseline gap-2 tabular-nums">
                  <span className="font-display text-4xl font-extrabold tracking-tight">
                    {formatMoney(pkg.usd, activeCurrency, settings.customRates)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isFeatured ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {activeCurrency} flat
                  </span>
                </div>
                <div
                  className={`text-xs mt-1 tabular-nums ${
                    isFeatured ? 'text-tealbrand-glow' : 'text-slate-500'
                  }`}
                >
                  {activeCurrency === 'USD'
                    ? `${pkg.revisions} included`
                    : `Base price $${pkg.usd} USD · ${pkg.revisions}`}
                </div>

                <div
                  className={`my-5 h-px ${
                    isFeatured ? 'bg-white/15' : 'bg-slate-200'
                  }`}
                />

                <ul
                  className={`space-y-3 text-sm flex-1 ${
                    isFeatured ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  {pkg.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isFeatured ? 'text-gold-light' : 'text-tealbrand'
                        }`}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => handleBookPackage(pkg.id)}
                  className={`mt-6 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isFeatured
                      ? 'bg-gold hover:bg-gold-light text-navy'
                      : 'bg-navy hover:bg-navy-light text-white'
                  }`}
                >
                  Select {pkg.tierLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works & WhatsApp Order Builder */}
      <section
        id="booking-desk"
        className="grid lg:grid-cols-12 gap-6 items-start scroll-mt-24"
      >
        {/* Left: Process & Accepted Payments */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <h3 className="font-display text-lg font-bold text-navy">
              How it works
            </h3>
            <ol className="space-y-4">
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-semibold text-tealbrand-dark pt-0.5 tabular-nums">
                  01
                </span>
                <div>
                  <div className="text-sm font-semibold text-navy">
                    Send your old CV, photo, or voice note
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Share past roles, dates, schooling, and target job title over WhatsApp. Multimodal intake parses PDFs, photos, audio, and pasted notes directly.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-semibold text-tealbrand-dark pt-0.5 tabular-nums">
                  02
                </span>
                <div>
                  <div className="text-sm font-semibold text-navy">
                    Fact-verified draft &amp; watermarked preview
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Every number, date, and title is audited against your original notes before preview delivery—no fabricated claims or filler jargon.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-semibold text-tealbrand-dark pt-0.5 tabular-nums">
                  03
                </span>
                <div>
                  <div className="text-sm font-semibold text-navy">
                    Approve, settle balance, download PDF
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Once you sign off on the preview, settle via your preferred regional method and receive the unwatermarked print-ready PDF right away.
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <h3 className="text-sm font-semibold text-navy">
              Accepted regional payment methods
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {PAYMENT_METHODS.join(' · ')}
            </p>
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between gap-3">
              <span>
                {settings.whatsapp
                  ? `WhatsApp linked: +${settings.whatsapp.replace(/[^\d]/g, '')}`
                  : 'WhatsApp number not configured yet'}
              </span>
              <button
                type="button"
                onClick={onOpenScripts}
                className="font-semibold text-tealbrand-dark hover:underline whitespace-nowrap cursor-pointer"
              >
                Configure
              </button>
            </div>
          </div>
        </div>

        {/* Right: Interactive WhatsApp Booking Builder */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-navy">
                WhatsApp booking builder
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate a ready-to-send client message or log the lead straight into Orders.
              </p>
            </div>
            <span className="font-mono text-xs text-tealbrand-dark font-medium tabular-nums">
              {priceLine}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="booking-client-name"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Client Name
              </label>
              <input
                id="booking-client-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Devon Campbell"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="booking-country"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Country / Island
              </label>
              <input
                id="booking-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g., Trinidad & Tobago"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="booking-package"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Package
              </label>
              <select
                id="booking-package"
                value={pkgId}
                onChange={(e) => setPkgId(e.target.value as PackageId)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
              >
                {PACKAGE_LIST.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatMoney(p.usd, activeCurrency, settings.customRates, true)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="booking-payment"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Preferred Payment
              </label>
              <select
                id="booking-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="booking-role"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Target Job Role
              </label>
              <input
                id="booking-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Remote Customer Operations Specialist"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:border-tealbrand focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Live WhatsApp message preview
            </div>
            <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
              {orderMessage}
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (!cleanWa) {
                  onNotify('Add your WhatsApp number inside Scripts to pre-fill direct chat.');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tealbrand hover:bg-tealbrand-dark text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in WhatsApp
            </a>
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-navy text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Message
            </button>
            <button
              type="button"
              onClick={handleLogLeadClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-navy hover:bg-navy-light text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ml-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Lead in Orders
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
