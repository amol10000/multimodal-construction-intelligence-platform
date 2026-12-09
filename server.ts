import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }
  }
  throw lastErr;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  let raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      raw = String(parsed.error.message);
    }
  } catch {
    // Keep original string
  }

  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI model is temporarily experiencing high demand. Please retry in a few seconds.',
    };
  }
  return { status: 500, message: raw || 'Failed to complete AI request.' };
}

function clampBox(box: unknown): [number, number, number, number] {
  if (!Array.isArray(box) || box.length !== 4) {
    return [100, 100, 300, 300];
  }
  const nums = box.map((v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1000, Math.round(n)));
  });
  const ymin = Math.min(nums[0], nums[2]);
  const xmin = Math.min(nums[1], nums[3]);
  const ymax = Math.max(ymin + 20, nums[2]);
  const xmax = Math.max(xmin + 20, nums[3]);
  return [ymin, xmin, Math.min(1000, ymax), Math.min(1000, xmax)];
}

function safeParseModelJson(raw: string | undefined): Record<string, unknown> {
  const cleaned = (raw ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return {};
  return JSON.parse(cleaned) as Record<string, unknown>;
}

async function startServer() {
  const app = express();
  const apiRouter = express.Router();

  apiRouter.use(express.json({ limit: '25mb' }));
  apiRouter.use((_req, res, next) => {
    res.type('application/json');
    next();
  });

  apiRouter.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'construction-intelligence-api' });
  });

  // 1. Safety Analysis Endpoint
  apiRouter.post('/safety/analyze', async (req, res) => {
    try {
      const { imageBase64, mimeType, siteName, siteZone } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'Image payload is required.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const validMime = typeof mimeType === 'string' && mimeType.startsWith('image/')
        ? mimeType
        : 'image/jpeg';

      const ai = createGeminiClient();
      const prompt = [
        `Inspect this construction site photograph for worker Personal Protective Equipment (PPE) compliance and visible safety hazards.`,
        `Site: ${String(siteName || 'Active Construction Site').slice(0, 140)}`,
        `Zone: ${String(siteZone || 'General Work Area').slice(0, 100)}`,
        `Carefully count visible workers, identify every person missing a safety helmet (hard hat) or high-visibility safety vest/jacket, note compliant PPE where clearly visible, and flag other visible hazards (unguarded edges, rebar caps, scaffolding issues, trip/debris risks).`,
        `For every finding, provide accurate normalized 2D bounding box coordinates [ymin, xmin, ymax, xmax] scaled from 0 to 1000 matching the image.`,
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              { inlineData: { mimeType: validMime, data: cleanBase64 } },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              'You are a certified OSHA & construction safety vision inspector. Return strictly accurate observations from the uploaded photograph without fabricating workers or hazards that are not visible.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                workersDetected: { type: Type.INTEGER },
                helmetsMissing: { type: Type.INTEGER },
                vestsMissing: { type: Type.INTEGER },
                complianceRate: { type: Type.NUMBER },
                riskLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Critical'] },
                summary: { type: Type.STRING },
                findings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      category: {
                        type: Type.STRING,
                        enum: ['missing_helmet', 'missing_vest', 'ppe_compliant', 'site_hazard'],
                      },
                      severity: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Critical'] },
                      description: { type: Type.STRING },
                      box_2d: {
                        type: Type.ARRAY,
                        items: { type: Type.INTEGER },
                      },
                    },
                    required: ['id', 'label', 'category', 'severity', 'description', 'box_2d'],
                  },
                },
              },
              required: [
                'workersDetected',
                'helmetsMissing',
                'vestsMissing',
                'complianceRate',
                'riskLevel',
                'summary',
                'findings',
              ],
            },
          },
        }),
      );

      const parsed = safeParseModelJson(response.text);
      const workersDetected = Math.max(0, Math.round(Number(parsed.workersDetected) || 0));
      const helmetsMissing = Math.max(0, Math.round(Number(parsed.helmetsMissing) || 0));
      const vestsMissing = Math.max(0, Math.round(Number(parsed.vestsMissing) || 0));
      const complianceRate = Math.max(0, Math.min(100, Math.round((Number(parsed.complianceRate) || 0) * 10) / 10));
      const allowedRisks = ['Low', 'Medium', 'High', 'Critical'];
      const riskLevel = allowedRisks.includes(String(parsed.riskLevel))
        ? String(parsed.riskLevel)
        : 'Medium';
      const findings = Array.isArray(parsed.findings)
        ? parsed.findings.slice(0, 25).map((f: Record<string, unknown>, idx: number) => ({
            id: String(f.id || `finding-${idx + 1}`).slice(0, 40),
            label: String(f.label || 'Safety Observation').slice(0, 80),
            category: ['missing_helmet', 'missing_vest', 'ppe_compliant', 'site_hazard'].includes(String(f.category))
              ? String(f.category)
              : 'site_hazard',
            severity: allowedRisks.includes(String(f.severity)) ? String(f.severity) : 'Medium',
            description: String(f.description || '').slice(0, 300),
            box_2d: clampBox(f.box_2d),
          }))
        : [];

      res.json({
        workersDetected,
        helmetsMissing,
        vestsMissing,
        complianceRate,
        riskLevel,
        summary: String(parsed.summary || 'Safety inspection complete.').slice(0, 1900),
        findings,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Crack Detection Endpoint
  apiRouter.post('/cracks/analyze', async (req, res) => {
    try {
      const { imageBase64, mimeType, structureName, elementType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'Concrete image payload is required.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      const validMime = typeof mimeType === 'string' && mimeType.startsWith('image/')
        ? mimeType
        : 'image/jpeg';

      const ai = createGeminiClient();
      const prompt = [
        `Perform a structural visual inspection of this concrete surface image.`,
        `Structure: ${String(structureName || 'Concrete Structure').slice(0, 140)}`,
        `Element Type: ${String(elementType || 'Column / Wall').slice(0, 80)}`,
        `Detect and localize all visible concrete cracks, spalling, honeycombing, or delamination.`,
        `For each detected crack, provide type (e.g. Diagonal Shear Crack, Hairline Shrinkage, Flexural Crack, Map Cracking, Spalling), severity (Minor, Moderate, Severe, Critical), estimated width in mm, estimated visible length in cm, orientation, and normalized bounding box [ymin, xmin, ymax, xmax] scaled 0..1000.`,
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              { inlineData: { mimeType: validMime, data: cleanBase64 } },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction:
              'You are a licensed structural concrete inspection engineer. Identify only visible cracks and surface defects in the photograph, with precise bounding boxes in 0..1000 coordinates.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                cracksDetected: { type: Type.INTEGER },
                maxSeverity: {
                  type: Type.STRING,
                  enum: ['None', 'Minor', 'Moderate', 'Severe', 'Critical'],
                },
                estimatedMaxWidthMm: { type: Type.NUMBER },
                structuralRecommendation: { type: Type.STRING },
                cracks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      crackType: { type: Type.STRING },
                      severity: { type: Type.STRING, enum: ['Minor', 'Moderate', 'Severe', 'Critical'] },
                      estimatedWidthMm: { type: Type.NUMBER },
                      estimatedLengthCm: { type: Type.NUMBER },
                      orientation: { type: Type.STRING },
                      description: { type: Type.STRING },
                      box_2d: {
                        type: Type.ARRAY,
                        items: { type: Type.INTEGER },
                      },
                    },
                    required: [
                      'id',
                      'crackType',
                      'severity',
                      'estimatedWidthMm',
                      'estimatedLengthCm',
                      'orientation',
                      'description',
                      'box_2d',
                    ],
                  },
                },
              },
              required: [
                'cracksDetected',
                'maxSeverity',
                'estimatedMaxWidthMm',
                'structuralRecommendation',
                'cracks',
              ],
            },
          },
        }),
      );

      const parsed = safeParseModelJson(response.text);
      const cracksDetected = Math.max(0, Math.round(Number(parsed.cracksDetected) || 0));
      const allowedMax = ['None', 'Minor', 'Moderate', 'Severe', 'Critical'];
      const allowedCrack = ['Minor', 'Moderate', 'Severe', 'Critical'];
      const maxSeverity = allowedMax.includes(String(parsed.maxSeverity))
        ? String(parsed.maxSeverity)
        : 'Moderate';
      const estimatedMaxWidthMm = Math.max(0, Math.round((Number(parsed.estimatedMaxWidthMm) || 0) * 100) / 100);
      const cracks = Array.isArray(parsed.cracks)
        ? parsed.cracks.slice(0, 25).map((c: Record<string, unknown>, idx: number) => ({
            id: String(c.id || `crack-${idx + 1}`).slice(0, 40),
            crackType: String(c.crackType || 'Concrete Crack').slice(0, 80),
            severity: allowedCrack.includes(String(c.severity)) ? String(c.severity) : 'Moderate',
            estimatedWidthMm: Math.max(0.05, Math.round((Number(c.estimatedWidthMm) || 0.3) * 100) / 100),
            estimatedLengthCm: Math.max(1, Math.round((Number(c.estimatedLengthCm) || 10) * 10) / 10),
            orientation: String(c.orientation || 'Diagonal').slice(0, 40),
            description: String(c.description || '').slice(0, 300),
            box_2d: clampBox(c.box_2d),
          }))
        : [];

      res.json({
        cracksDetected,
        maxSeverity,
        estimatedMaxWidthMm,
        structuralRecommendation: String(
          parsed.structuralRecommendation || 'Monitor crack width and seal per ACI 224 guidelines.',
        ).slice(0, 1900),
        cracks,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Project Planning Endpoint
  apiRouter.post('/planning/generate', async (req, res) => {
    try {
      const { projectTitle, projectType, areaSqFt, floors, startDate, location, specialRequirements } =
        req.body ?? {};
      if (!projectTitle || !projectType) {
        res.status(400).json({ error: 'Project title and project type are required.' });
        return;
      }

      const ai = createGeminiClient();
      const prompt = [
        `Generate a realistic, engineering-grade construction schedule broken into sequential and overlapping phases.`,
        `Project Title: ${String(projectTitle).slice(0, 140)}`,
        `Project Type: ${String(projectType).slice(0, 80)}`,
        `Total Built-Up Area: ${Number(areaSqFt) || 10000} sq ft`,
        `Stories / Floors: ${Number(floors) || 2}`,
        `Target Start Date: ${String(startDate || '2026-01-15').slice(0, 20)}`,
        `Site Location: ${String(location || 'Urban Metro').slice(0, 100)}`,
        `Special Constraints: ${String(specialRequirements || 'Standard municipal code compliance').slice(0, 400)}`,
        `Produce 7 to 10 logical construction phases (from Site Mobilization & Excavation through MEP Rough-In, Finishes, and Commissioning) with startWeek (starting at week 1), durationWeeks, dependencies, key milestone, recommended crewSize, and 2-4 concrete deliverables per phase.`,
      ].join('\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a senior construction project planner (PMP / CPM specialist). Provide realistic week-by-week scheduling scaled accurately to building area and floor count.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                totalDurationWeeks: { type: Type.INTEGER },
                criticalPathNote: { type: Type.STRING },
                phases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      phaseName: { type: Type.STRING },
                      category: { type: Type.STRING },
                      startWeek: { type: Type.INTEGER },
                      durationWeeks: { type: Type.INTEGER },
                      dependencies: { type: Type.STRING },
                      milestone: { type: Type.STRING },
                      crewSize: { type: Type.INTEGER },
                      deliverables: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: [
                      'id',
                      'phaseName',
                      'category',
                      'startWeek',
                      'durationWeeks',
                      'dependencies',
                      'milestone',
                      'crewSize',
                      'deliverables',
                    ],
                  },
                },
              },
              required: ['totalDurationWeeks', 'criticalPathNote', 'phases'],
            },
          },
        }),
      );

      const parsed = safeParseModelJson(response.text);
      const phases = Array.isArray(parsed.phases)
        ? parsed.phases.slice(0, 25).map((p: Record<string, unknown>, idx: number) => ({
            id: String(p.id || `phase-${idx + 1}`).slice(0, 40),
            phaseName: String(p.phaseName || `Phase ${idx + 1}`).slice(0, 100),
            category: String(p.category || 'Construction').slice(0, 60),
            startWeek: Math.max(1, Math.round(Number(p.startWeek) || 1)),
            durationWeeks: Math.max(1, Math.round(Number(p.durationWeeks) || 2)),
            dependencies: String(p.dependencies || 'None').slice(0, 100),
            milestone: String(p.milestone || 'Phase Sign-off').slice(0, 100),
            crewSize: Math.max(1, Math.round(Number(p.crewSize) || 8)),
            deliverables: Array.isArray(p.deliverables)
              ? p.deliverables.slice(0, 6).map((d) => String(d).slice(0, 120))
              : [],
          }))
        : [];

      const computedMaxWeek = phases.reduce(
        (max: number, ph: { startWeek: number; durationWeeks: number }) =>
          Math.max(max, ph.startWeek + ph.durationWeeks - 1),
        1,
      );
      const totalDurationWeeks = Math.max(
        computedMaxWeek,
        Math.round(Number(parsed.totalDurationWeeks) || computedMaxWeek),
      );

      res.json({
        totalDurationWeeks,
        criticalPathNote: String(
          parsed.criticalPathNote || 'Critical path tracks foundation curing, structural framing, and MEP commissioning.',
        ).slice(0, 1400),
        phases,
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. AI Executive Report Synthesis Endpoint
  apiRouter.post('/reports/generate', async (req, res) => {
    try {
      const {
        projectName,
        inspectorName,
        safetyInspections,
        crackAnalyses,
        schedules,
        costEstimates,
      } = req.body ?? {};

      const ai = createGeminiClient();
      const contextPayload = {
        projectName: String(projectName || 'Construction Operations Portfolio').slice(0, 140),
        inspectorName: String(inspectorName || 'Lead Civil Engineer').slice(0, 120),
        safetyInspections: Array.isArray(safetyInspections) ? safetyInspections.slice(0, 8) : [],
        crackAnalyses: Array.isArray(crackAnalyses) ? crackAnalyses.slice(0, 8) : [],
        schedules: Array.isArray(schedules) ? schedules.slice(0, 5) : [],
        costEstimates: Array.isArray(costEstimates) ? costEstimates.slice(0, 5) : [],
      };

      const prompt = [
        `Synthesize an engineering-grade Construction Intelligence Report based ONLY on the recorded inspection, crack detection, schedule, and cost estimation data below.`,
        `If any module has zero recorded entries yet, state transparently that no runs have been logged for that module yet and recommend running it before sign-off.`,
        JSON.stringify(contextPayload, null, 2),
      ].join('\n\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a Principal Construction Director writing a formal engineering audit and executive summary report. Be concrete, cite exact numbers from the supplied data, and never invent measurements not present in the payload.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reportTitle: { type: Type.STRING },
                overallRiskRating: {
                  type: Type.STRING,
                  enum: ['Low', 'Moderate', 'Elevated', 'Critical'],
                },
                executiveSummary: { type: Type.STRING },
                safetyOverview: { type: Type.STRING },
                structuralOverview: { type: Type.STRING },
                scheduleCostOverview: { type: Type.STRING },
                recommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'reportTitle',
                'overallRiskRating',
                'executiveSummary',
                'safetyOverview',
                'structuralOverview',
                'scheduleCostOverview',
                'recommendations',
              ],
            },
          },
        }),
      );

      const parsed = safeParseModelJson(response.text);
      const allowedRating = ['Low', 'Moderate', 'Elevated', 'Critical'];
      const overallRiskRating = allowedRating.includes(String(parsed.overallRiskRating))
        ? String(parsed.overallRiskRating)
        : 'Moderate';

      res.json({
        reportTitle: String(parsed.reportTitle || `${contextPayload.projectName} — Engineering Audit`).slice(0, 160),
        overallRiskRating,
        executiveSummary: String(parsed.executiveSummary || '').slice(0, 2900),
        safetyOverview: String(parsed.safetyOverview || '').slice(0, 2400),
        structuralOverview: String(parsed.structuralOverview || '').slice(0, 2400),
        scheduleCostOverview: String(parsed.scheduleCostOverview || '').slice(0, 2400),
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 15).map((r: unknown) => String(r).slice(0, 300))
          : [],
      });
    } catch (err: unknown) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Catch-all 404 inside /api so unknown API endpoints always return JSON, never HTML
  apiRouter.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // JSON error handler for /api (catches malformed JSON, payload limit errors, etc.)
  apiRouter.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(status).json({ error: message });
    },
  );

  app.use('/api', apiRouter);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Construction Intelligence server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
