import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-helium';

const MAX_RETRIES = 2;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('Server API key is not configured. Check GEMINI_API_KEY in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function runJsonInteraction<T>(params: {
  systemInstruction: string;
  input: string | Array<Record<string, unknown>>;
  schema: Record<string, unknown>;
  thinkingLevel?: 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getClient();
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: params.systemInstruction,
        input: params.input as never,
        store: false,
        generation_config: {
          thinking_level: params.thinkingLevel ?? 'high',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Model returned an empty response.');
      }

      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      return JSON.parse(cleaned) as T;
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|502|500|timeout|network/i.test(msg);
      if (!isTransient || attempt === MAX_RETRIES) {
        break;
      }
      await new Promise((res) => setTimeout(res, 650 * Math.pow(2, attempt)));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini analysis failed.');
}

const ALLOWED_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/webm',
];

function getBlockType(mimeType: string): 'image' | 'document' | 'audio' | null {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'document';
  if (mimeType.startsWith('audio/')) return 'audio';
  return null;
}

export async function analyzeIntake(payload: {
  rawText?: string;
  targetRole?: string;
  attachment?: { mimeType: string; dataBase64: string; fileName?: string };
}) {
  const rawText = (payload.rawText || '').trim().slice(0, 40000);
  const targetRole = (payload.targetRole || '').trim().slice(0, 200);

  if (!rawText && !payload.attachment) {
    throw new Error('Provide pasted CV notes, a voice-note transcript, or upload an image, PDF, or audio file.');
  }

  const contentBlocks: Array<Record<string, unknown>> = [];

  if (payload.attachment) {
    const mimeType = payload.attachment.mimeType.toLowerCase().trim();
    if (!ALLOWED_MIME_PREFIXES.includes(mimeType)) {
      throw new Error(`Unsupported file type: ${mimeType}. Use PNG, JPG, WEBP, PDF, MP3, WAV, M4A, OGG, or WEBM.`);
    }
    const blockType = getBlockType(mimeType);
    if (!blockType) {
      throw new Error(`Unsupported media type: ${mimeType}.`);
    }
    // Limit base64 payload (~12 MB binary ≈ 16M chars)
    if (payload.attachment.dataBase64.length > 16_500_000) {
      throw new Error('Uploaded file exceeds the 12 MB limit.');
    }
    contentBlocks.push({
      type: blockType,
      mime_type: mimeType,
      data: payload.attachment.dataBase64,
    });
  }

  contentBlocks.push({
    type: 'text',
    text: [
      'Analyze this client intake material (CV text, voice-note transcript, image, PDF, or audio recording) and extract accurate, structured CV & cover letter fields.',
      targetRole ? `Target role requested by client: ${targetRole}` : '',
      rawText ? `Client notes / text:\n${rawText}` : 'Extract all information strictly from the attached file.',
      'STRICT ACCURACY RULES:',
      '1. NEVER invent, guess, or fabricate numbers, dates, job titles, employers, schools, certifications, phone numbers, or email addresses.',
      '2. If a detail is missing or unclear, leave the field blank (or omit that metric) and explicitly add a clear note in `missingFields` or `unverifiedOrAmbiguous`.',
      '3. Format `exp` using EXACTLY this layout so our CV parser reads it cleanly: one role block per job separated by a blank line, header line "Role | Company | Dates", followed by bullet lines starting with "- ".',
      '4. Format `skills` as a comma-separated list of skills explicitly evidenced or named in the source.',
      '5. Keep `summary` crisp (2-3 sentences), ATS-friendly, and 100% factual.',
      '6. In `unverifiedOrAmbiguous`, flag vague metrics, missing end dates, overlapping timelines, spelling errors, or ambiguous audio words with an exact short quote.',
    ]
      .filter(Boolean)
      .join('\n\n'),
  });

  return runJsonInteraction({
    systemInstruction:
      'You are NextDraft’s zero-hallucination CV intake analyst. Your highest priority is 100% factual accuracy. You never extrapolate or invent metrics, employers, dates, or credentials.',
    input: contentBlocks,
    thinkingLevel: 'high',
    schema: {
      type: 'object',
      properties: {
        extracted: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            title: { type: 'string' },
            contact: { type: 'string', description: 'Format: Phone · Email · Location (omit missing items)' },
            summary: { type: 'string' },
            exp: { type: 'string', description: 'Role | Company | Dates\\n- bullet\\n\\nRole 2 | Company 2 | Dates\\n- bullet' },
            edu: { type: 'string' },
            skills: { type: 'string', description: 'Comma-separated list' },
            clCompany: { type: 'string' },
            clRecipient: { type: 'string' },
          },
          required: ['name', 'title', 'contact', 'summary', 'exp', 'edu', 'skills', 'clCompany', 'clRecipient'],
        },
        missingFields: {
          type: 'array',
          items: { type: 'string' },
          description: 'Essential details missing from the source that the operator should request from the client.',
        },
        unverifiedOrAmbiguous: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              item: { type: 'string' },
              quote: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['item', 'quote', 'reason'],
          },
        },
        detectedLanguage: { type: 'string' },
        evidenceNotes: {
          type: 'array',
          items: { type: 'string' },
          description: 'Concise factual notes summarizing what was reliably extracted.',
        },
      },
      required: ['extracted', 'missingFields', 'unverifiedOrAmbiguous', 'detectedLanguage', 'evidenceNotes'],
    },
  });
}

export async function auditDocument(payload: {
  docMode: 'cv' | 'cover';
  rawSource?: string;
  targetJob?: string;
  document: {
    name: string;
    title: string;
    contact: string;
    summary: string;
    exp: string;
    edu: string;
    skills: string;
    clCompany: string;
    clRecipient: string;
    clBody: string;
  };
}) {
  const hasTargetJob = Boolean((payload.targetJob || '').trim());
  const rawSource = (payload.rawSource || '').trim().slice(0, 30000);
  const targetJob = (payload.targetJob || '').trim().slice(0, 15000);

  const docSnapshot = JSON.stringify(payload.document, null, 2).slice(0, 30000);

  return runJsonInteraction({
    systemInstruction:
      'You are NextDraft’s strict fact-verification and ATS compliance auditor. Compare the drafted CV/cover letter against the client raw source notes (when provided) and the target job posting (when provided). Never invent arbitrary numeric scores. Give concrete, evidence-cited pass/fail checks and flag any unsupported or fabricated claims.',
    input: [
      `Active document mode: ${payload.docMode === 'cv' ? 'CV / Resume' : 'Cover Letter'}`,
      `Drafted Document JSON:\n${docSnapshot}`,
      rawSource
        ? `Client Raw Source Notes (ground truth):\n${rawSource}`
        : 'Client Raw Source Notes: (Not provided — perform internal consistency, typo, timeline, and clarity audit only, and clearly note that cross-source verification needs raw notes.)',
      hasTargetJob
        ? `Target Job Posting:\n${targetJob}`
        : 'Target Job Posting: (Not provided — leave keyword matched/missing arrays empty and set hasTargetJob to false.)',
      'Audit rules:',
      '1. In `factIssues`, flag ANY number, percentage, date, title, certification, or skill in the draft that is NOT supported by the raw source notes (severity: "critical"), plus timeline gaps, typos, passive phrasing, or missing contact details ("warning" / "info"). Quote the exact claim and source evidence.',
      '2. `factCheckStatus` must be "unverified_claims" if there is any critical unsupported claim, "warnings" if only warnings exist, or "verified" if everything checked out cleanly.',
      '3. In `atsChecklist`, include 7 objective, concrete binary checks relevant to the active mode (e.g., Contact details complete, Clear target title, Parseable date ranges, Strong action verbs, Quantified results where supported, No first-person filler pronouns in CV, Spellcheck & formatting consistency).',
      '4. In `keywordAnalysis`, ONLY extract keywords actually appearing in the Target Job Posting. Never recommend inserting a keyword dishonestly — in `truthfulNote`, clarify whether the candidate already has evidence for it or must confirm first.',
    ].join('\n\n'),
    thinkingLevel: 'high',
    schema: {
      type: 'object',
      properties: {
        factCheckStatus: {
          type: 'string',
          enum: ['verified', 'warnings', 'unverified_claims'],
        },
        executiveSummary: { type: 'string' },
        factIssues: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              severity: { type: 'string', enum: ['critical', 'warning', 'info'] },
              claim: { type: 'string' },
              sourceEvidence: { type: 'string' },
              recommendation: { type: 'string' },
            },
            required: ['severity', 'claim', 'sourceEvidence', 'recommendation'],
          },
        },
        atsChecklist: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              check: { type: 'string' },
              passed: { type: 'boolean' },
              detail: { type: 'string' },
            },
            required: ['check', 'passed', 'detail'],
          },
        },
        keywordAnalysis: {
          type: 'object',
          properties: {
            hasTargetJob: { type: 'boolean' },
            matched: { type: 'array', items: { type: 'string' } },
            missing: { type: 'array', items: { type: 'string' } },
            suggestedPlacements: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  keyword: { type: 'string' },
                  where: { type: 'string' },
                  truthfulNote: { type: 'string' },
                },
                required: ['keyword', 'where', 'truthfulNote'],
              },
            },
          },
          required: ['hasTargetJob', 'matched', 'missing', 'suggestedPlacements'],
        },
      },
      required: ['factCheckStatus', 'executiveSummary', 'factIssues', 'atsChecklist', 'keywordAnalysis'],
    },
  });
}

export async function polishDocument(payload: {
  mode: 'cv_summary' | 'cv_experience' | 'cover_letter' | 'linkedin';
  targetTitle?: string;
  targetJob?: string;
  rawSource?: string;
  currentText: string;
  clientName?: string;
  company?: string;
  recipient?: string;
}) {
  const modeInstructions: Record<string, string> = {
    cv_summary:
      'Rewrite the Professional Summary into a tight, sharp 2-3 sentence ATS-friendly summary tailored to the target role. No first-person pronouns ("I", "my"). Zero fabricated stats.',
    cv_experience:
      'Rewrite the Experience section using strong past-tense action verbs (present-tense for current role) and achievement-first phrasing. Preserve the EXACT parser format: "Role | Company | Dates" header lines, "- " bullets, blank line between roles. Zero fabricated numbers or dates.',
    cover_letter:
      'Write/polish a confident, human, 3-paragraph cover letter body (no header/signature block, just the body paragraphs separated by blank lines) tailored to the target role and company. Strictly grounded in provided facts.',
    linkedin:
      'Write an ATS- and recruiter-searchable LinkedIn Headline (max 220 characters) AND a sharp, authentic LinkedIn About section (2 concise paragraphs, first-person allowed). Put the About section in `polishedText` and also populate `linkedInHeadline` and `linkedInAbout`. Strictly grounded in provided facts.',
  };

  return runJsonInteraction({
    systemInstruction:
      'You are NextDraft’s principal CV editor. Rewrite client copy to sound crisp, confident, and recruiter-ready while keeping 100% factual fidelity. NEVER invent numbers, percentages, tools, degrees, or dates. If stronger proof would help, add a concise question in `followUpQuestions` for the operator to ask the client.',
    input: [
      `Task: ${modeInstructions[payload.mode] || modeInstructions.cv_summary}`,
      payload.clientName ? `Client Name: ${payload.clientName}` : '',
      payload.targetTitle ? `Target Role: ${payload.targetTitle}` : '',
      payload.company ? `Target Company: ${payload.company}` : '',
      payload.recipient ? `Recipient: ${payload.recipient}` : '',
      payload.targetJob ? `Target Job Posting:\n${payload.targetJob.slice(0, 12000)}` : '',
      payload.rawSource ? `Ground-Truth Raw Notes:\n${payload.rawSource.slice(0, 20000)}` : '',
      `Current Draft Text:\n${payload.currentText.slice(0, 20000)}`,
      'Return structured changes explaining each meaningful edit so the operator can verify every line before applying.',
    ]
      .filter(Boolean)
      .join('\n\n'),
    thinkingLevel: 'high',
    schema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['cv_summary', 'cv_experience', 'cover_letter', 'linkedin'],
        },
        polishedText: { type: 'string' },
        linkedInHeadline: { type: 'string' },
        linkedInAbout: { type: 'string' },
        changesMade: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              before: { type: 'string' },
              after: { type: 'string' },
              rationale: { type: 'string' },
            },
            required: ['before', 'after', 'rationale'],
          },
        },
        preservedFacts: {
          type: 'array',
          items: { type: 'string' },
          description: 'Key metrics, roles, dates, or credentials faithfully retained.',
        },
        followUpQuestions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Short questions to ask the client via WhatsApp to gather real missing metrics.',
        },
      },
      required: ['mode', 'polishedText', 'changesMade', 'preservedFacts', 'followUpQuestions'],
    },
  });
}

export function parseLinkedInProfileUrl(rawUrl: string): {
  canonicalUrl: string;
  slug: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Enter a LinkedIn profile URL (e.g., https://www.linkedin.com/in/your-name).');
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Enter a valid LinkedIn profile URL (e.g., https://www.linkedin.com/in/your-name).');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only standard https:// LinkedIn profile URLs are supported.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) {
    throw new Error('URL must point to linkedin.com (e.g., https://www.linkedin.com/in/your-name).');
  }
  const match = parsed.pathname.match(/^\/in\/([a-zA-Z0-9\-_%]+)\/?/);
  if (!match || !match[1]) {
    throw new Error('Provide a personal LinkedIn profile URL containing /in/<username>.');
  }
  const slug = decodeURIComponent(match[1]).replace(/\/+$/, '');
  return {
    canonicalUrl: `https://www.linkedin.com/in/${encodeURIComponent(slug)}`,
    slug,
  };
}

function safeExtractJson<T>(rawText: string): T | null {
  const fenced = rawText.match(/```json\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : (rawText.match(/(\{[\s\S]*\})/)?.[1] || '');
  if (!candidate) return null;
  try {
    return JSON.parse(candidate.trim()) as T;
  } catch {
    // Attempt cleanup of trailing commas
    try {
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, '$1').trim()) as T;
    } catch {
      return null;
    }
  }
}

export async function importLinkedInProfile(rawUrl: string) {
  const { canonicalUrl, slug } = parseLinkedInProfileUrl(rawUrl);
  const ai = getClient();

  let lastError: unknown;
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are NextDraft’s zero-hallucination LinkedIn profile extractor. Retrieve ONLY publicly accessible information about the exact LinkedIn profile URL provided. NEVER invent, guess, extrapolate, or conflate details from a different person with a similar name.',
        tools: [{ type: 'url_context' }, { type: 'google_search' }],
        store: false,
        generation_config: {
          thinking_level: 'high',
        },
        input: [
          `Inspect the exact LinkedIn profile URL: ${canonicalUrl} (handle slug: "${slug}").`,
          'Use url_context to check the page directly and google_search specifically for this exact LinkedIn profile URL/slug to retrieve any publicly indexed headline, location, current/past experience, education, summary/About, and skills.',
          'STRICT ACCURACY RULES:',
          '1. ONLY include facts directly confirmed by the retrieved URL or search results matching this exact /in/' + slug + ' profile.',
          '2. Do NOT infer or fabricate phone numbers, email addresses, dates, percentages, certifications, employers, or skills.',
          '3. If LinkedIn blocks access or only exposes a partial snippet (headline/current company), set `accessStatus` to "blocked" or "partial" honestly—never pad missing roles.',
          '4. Format `exp` as: "Role | Company | Dates\\n- bullet" with a blank line between roles (leave empty string if no roles were publicly verified).',
          '5. Format `contact` strictly with publicly listed location/URL only (e.g., "Port of Spain, Trinidad & Tobago · ' + canonicalUrl + '").',
          '6. In `compiledSourceText`, write a plain-text transcript summarizing ONLY the verified public facts retrieved so it can serve as ground truth for Fact Audit.',
          'Return ONLY a single valid JSON object inside a ```json``` block matching this exact structure:',
          `{
  "accessStatus": "full" | "partial" | "blocked",
  "extracted": {
    "name": "",
    "title": "",
    "contact": "",
    "summary": "",
    "exp": "",
    "edu": "",
    "skills": "",
    "clCompany": "",
    "clRecipient": "Hiring Manager",
    "linkedInHeadline": "",
    "linkedInAbout": ""
  },
  "compiledSourceText": "",
  "missingFields": [""],
  "unverifiedOrAmbiguous": [{ "item": "", "quote": "", "reason": "" }],
  "detectedLanguage": "English",
  "evidenceNotes": [""]
}`,
        ].join('\n\n'),
      });
      break;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /429|503|502|500|timeout|network/i.test(msg);
      if (!isTransient || attempt === MAX_RETRIES) {
        break;
      }
      await new Promise((res) => setTimeout(res, 650 * Math.pow(2, attempt)));
    }
  }

  if (!interaction) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to fetch LinkedIn profile right now.');
  }

  // Extract grounded web citations from model_output annotations
  const sourcesByUrl = new Map<string, { url: string; title?: string }>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
              sourcesByUrl.set(ann.url, { url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  const sources = Array.from(sourcesByUrl.values());

  const outputText = interaction.output_text?.trim() || '';
  const parsed = safeExtractJson<{
    accessStatus?: 'full' | 'partial' | 'blocked';
    extracted?: Record<string, string>;
    compiledSourceText?: string;
    missingFields?: string[];
    unverifiedOrAmbiguous?: Array<{ item: string; quote: string; reason: string }>;
    detectedLanguage?: string;
    evidenceNotes?: string[];
  }>(outputText);

  if (!parsed || !parsed.extracted) {
    return {
      extracted: {
        name: '',
        title: '',
        contact: canonicalUrl,
        summary: '',
        exp: '',
        edu: '',
        skills: '',
        clCompany: '',
        clRecipient: 'Hiring Manager',
        linkedInHeadline: '',
        linkedInAbout: '',
      },
      missingFields: [
        'LinkedIn blocked direct automated access to this profile’s full experience, education, and contact details.',
        'Open the profile on LinkedIn, click More → Save to PDF, and upload the PDF in AI Intake for 100% complete extraction.',
      ],
      unverifiedOrAmbiguous: [],
      detectedLanguage: 'English',
      evidenceNotes: [
        `Attempted public lookup for ${canonicalUrl}.`,
      ],
      linkedInMeta: {
        canonicalUrl,
        accessStatus: 'blocked' as const,
        compiledSourceText: '',
        sources,
      },
    };
  }

  const ex = parsed.extracted;
  const normalizedStatus =
    parsed.accessStatus === 'full' || parsed.accessStatus === 'partial' || parsed.accessStatus === 'blocked'
      ? parsed.accessStatus
      : ex.exp?.trim()
        ? 'partial'
        : 'blocked';

  const compiled =
    (parsed.compiledSourceText || '').trim() ||
    [
      ex.name ? `Name: ${ex.name}` : '',
      ex.linkedInHeadline || ex.title ? `Headline/Title: ${ex.linkedInHeadline || ex.title}` : '',
      ex.contact ? `Contact/Location: ${ex.contact}` : `LinkedIn: ${canonicalUrl}`,
      ex.summary || ex.linkedInAbout ? `Summary:\n${ex.summary || ex.linkedInAbout}` : '',
      ex.exp ? `Experience:\n${ex.exp}` : '',
      ex.edu ? `Education:\n${ex.edu}` : '',
      ex.skills ? `Skills: ${ex.skills}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

  const missing = Array.isArray(parsed.missingFields) ? [...parsed.missingFields] : [];
  if (normalizedStatus !== 'full') {
    const tip = 'For complete work history and exact dates, export from LinkedIn (More → Save to PDF) and upload it above.';
    if (!missing.some((m) => m.toLowerCase().includes('save to pdf'))) {
      missing.push(tip);
    }
  }

  return {
    extracted: {
      name: ex.name || '',
      title: ex.title || '',
      contact: ex.contact || canonicalUrl,
      summary: ex.summary || '',
      exp: ex.exp || '',
      edu: ex.edu || '',
      skills: ex.skills || '',
      clCompany: ex.clCompany || '',
      clRecipient: ex.clRecipient || 'Hiring Manager',
      linkedInHeadline: ex.linkedInHeadline || '',
      linkedInAbout: ex.linkedInAbout || '',
    },
    missingFields: missing,
    unverifiedOrAmbiguous: Array.isArray(parsed.unverifiedOrAmbiguous)
      ? parsed.unverifiedOrAmbiguous
      : [],
    detectedLanguage: parsed.detectedLanguage || 'English',
    evidenceNotes: Array.isArray(parsed.evidenceNotes) ? parsed.evidenceNotes : [],
    linkedInMeta: {
      canonicalUrl,
      accessStatus: normalizedStatus,
      compiledSourceText: compiled,
      sources,
    },
  };
}

export async function tailorScript(payload: {
  scriptType: string;
  region: string;
  industry: string;
  tone: string;
  priceLine: string;
  bundleLine: string;
  spots: number;
  whatsapp: string;
  paymentDetails: string;
}) {
  return runJsonInteraction({
    systemInstruction:
      'You write natural, trustworthy, high-converting WhatsApp and social outreach scripts for NextDraft, a regional 24-hour CV and cover letter studio. Keep copy human, clear, and zero-hype with accurate pricing and zero invented guarantees.',
    input: [
      `Script type: ${payload.scriptType}`,
      `Target region / audience: ${payload.region}`,
      `Target industry / role niche: ${payload.industry}`,
      `Tone: ${payload.tone}`,
      `Exact Starter CV price: ${payload.priceLine}`,
      `Exact Bundle price: ${payload.bundleLine}`,
      `Open spots today: ${payload.spots}`,
      payload.whatsapp ? `WhatsApp contact: +${payload.whatsapp.replace(/[^\d]/g, '')}` : 'WhatsApp contact: DM / WhatsApp me',
      payload.paymentDetails ? `Accepted payment details: ${payload.paymentDetails}` : 'Payment: PayPal, Wise, or local bank transfer once preview is approved',
      'Write the ready-to-send script verbatim with exact pricing included. In `notes`, include 1-2 short practical tips for sending it.',
    ].join('\n'),
    thinkingLevel: 'medium',
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        body: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['title', 'body', 'notes'],
    },
  });
}
