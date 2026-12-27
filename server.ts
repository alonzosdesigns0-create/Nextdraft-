import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeIntake,
  auditDocument,
  importLinkedInProfile,
  polishDocument,
  tailorScript,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '20mb' }));

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 403,
      message: 'API key was rejected. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Rate limit reached on the model API. Please retry shortly or check quota in Settings > Secrets.',
    };
  }
  if (/Unsupported|exceeds|Provide pasted|Enter a LinkedIn|Enter a valid LinkedIn|Only standard https|URL must point to linkedin|Provide a personal LinkedIn/i.test(msg)) {
    return { status: 400, message: msg };
  }
  return { status: 500, message: msg };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, model: 'gemini-helium' });
});

app.post('/api/analyze/intake', async (req: Request, res: Response) => {
  try {
    const { rawText, targetRole, attachment } = req.body || {};
    if (
      (rawText !== undefined && typeof rawText !== 'string') ||
      (targetRole !== undefined && typeof targetRole !== 'string')
    ) {
      res.status(400).json({ error: 'Invalid input types.' });
      return;
    }
    const result = await analyzeIntake({ rawText, targetRole, attachment });
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/analyze/linkedin', async (req: Request, res: Response) => {
  try {
    const { url } = req.body || {};
    if (typeof url !== 'string' || !url.trim()) {
      res.status(400).json({ error: 'Enter a LinkedIn profile URL (e.g., https://www.linkedin.com/in/your-name).' });
      return;
    }
    const result = await importLinkedInProfile(url);
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/analyze/audit', async (req: Request, res: Response) => {
  try {
    const { docMode, rawSource, targetJob, document } = req.body || {};
    if (!document || typeof document !== 'object') {
      res.status(400).json({ error: 'Document payload is required.' });
      return;
    }
    const result = await auditDocument({
      docMode: docMode === 'cover' ? 'cover' : 'cv',
      rawSource: typeof rawSource === 'string' ? rawSource : '',
      targetJob: typeof targetJob === 'string' ? targetJob : '',
      document,
    });
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/analyze/polish', async (req: Request, res: Response) => {
  try {
    const { mode, targetTitle, targetJob, rawSource, currentText, clientName, company, recipient } = req.body || {};
    const validModes = ['cv_summary', 'cv_experience', 'cover_letter', 'linkedin'];
    if (!validModes.includes(mode)) {
      res.status(400).json({ error: 'Invalid rewrite mode.' });
      return;
    }
    if (typeof currentText !== 'string' || !currentText.trim()) {
      res.status(400).json({ error: 'Provide text to rewrite before running AI Polish.' });
      return;
    }
    const result = await polishDocument({
      mode,
      targetTitle: typeof targetTitle === 'string' ? targetTitle : '',
      targetJob: typeof targetJob === 'string' ? targetJob : '',
      rawSource: typeof rawSource === 'string' ? rawSource : '',
      currentText,
      clientName: typeof clientName === 'string' ? clientName : '',
      company: typeof company === 'string' ? company : '',
      recipient: typeof recipient === 'string' ? recipient : '',
    });
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/analyze/script', async (req: Request, res: Response) => {
  try {
    const { scriptType, region, industry, tone, priceLine, bundleLine, spots, whatsapp, paymentDetails } = req.body || {};
    if (!scriptType || typeof scriptType !== 'string') {
      res.status(400).json({ error: 'Script type is required.' });
      return;
    }
    const result = await tailorScript({
      scriptType,
      region: typeof region === 'string' && region.trim() ? region.trim() : 'Caribbean & Global Remote',
      industry: typeof industry === 'string' && industry.trim() ? industry.trim() : 'General Corporate & Remote Roles',
      tone: typeof tone === 'string' && tone.trim() ? tone.trim() : 'Warm, direct, trustworthy',
      priceLine: typeof priceLine === 'string' ? priceLine : '$15 USD',
      bundleLine: typeof bundleLine === 'string' ? bundleLine : '$20 USD',
      spots: Math.max(1, Number(spots) || 3),
      whatsapp: typeof whatsapp === 'string' ? whatsapp : '',
      paymentDetails: typeof paymentDetails === 'string' ? paymentDetails : '',
    });
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NextDraft server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
