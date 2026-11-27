import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = import.meta.dirname;
const IS_PROD = process.env.NODE_ENV === 'production';

type HazardCategory =
  | 'broken_wire'
  | 'transformer_fault'
  | 'waterlogging_electrical'
  | 'exposed_sparking_cable'
  | 'damaged_pole';

interface PublicHazardSnapshotItem {
  trackingCode: string;
  category: HazardCategory;
  severity: string;
  status: string;
  state: string;
  city: string;
  zone: string;
  landmark: string;
  assetId?: string;
  lat: number;
  lng: number;
  duplicateConfirmations: number;
  estimatedResolutionTime?: string;
  reportedAt: string;
  updatedAt: string;
  citizenPiiProtected: true;
}

let openDataHazardsCache: PublicHazardSnapshotItem[] = [
  {
    trackingCode: 'CS-BHL-2026-0142',
    category: 'broken_wire',
    severity: 'critical',
    status: 'dispatched',
    state: 'Chhattisgarh',
    city: 'Bhilai',
    zone: 'Supela (G.E. Road Corridor)',
    landmark: 'Near Akashganga Market pedestrian crossing',
    assetId: 'BHL-POLE-SUP-104',
    lat: 21.2091,
    lng: 81.3318,
    duplicateConfirmations: 0,
    estimatedResolutionTime: '1–2 hours',
    reportedAt: '2026-11-26T08:15:00+05:30',
    updatedAt: '2026-11-26T08:42:00+05:30',
    citizenPiiProtected: true,
  },
  {
    trackingCode: 'CS-BHL-2026-0141',
    category: 'waterlogging_electrical',
    severity: 'high',
    status: 'field_cleared_pending_verification',
    state: 'Chhattisgarh',
    city: 'Bhilai',
    zone: 'Civic Centre & Sector 1',
    landmark: 'Behind Indira Place parking feeder pillar box',
    assetId: 'BHL-FDR-CIV-012',
    lat: 21.1941,
    lng: 81.3514,
    duplicateConfirmations: 0,
    estimatedResolutionTime: 'Final check (~30 mins)',
    reportedAt: '2026-11-26T06:40:00+05:30',
    updatedAt: '2026-11-26T09:10:00+05:30',
    citizenPiiProtected: true,
  },
];

const whatsappIntakeQueue: {
  id: string;
  trackingCode: string;
  category: HazardCategory;
  city: string;
  zone: string;
  landmark: string;
  description: string;
  receivedAt: string;
  senderHash: string;
}[] = [];

function detectCategoryFromText(text: string): HazardCategory {
  const q = text.toLowerCase();
  if (q.includes('water') || q.includes('rain') || q.includes('puddle') || q.includes('baarish') || q.includes('paani') || q.includes('जलभराव')) {
    return 'waterlogging_electrical';
  }
  if (q.includes('transformer') || q.includes('trans') || q.includes('smoke') || q.includes('oil') || q.includes('ट्रांसफार्मर')) {
    return 'transformer_fault';
  }
  if (q.includes('spark') || q.includes('exposed') || q.includes('box') || q.includes('cable') || q.includes('चिंगारी')) {
    return 'exposed_sparking_cable';
  }
  if (q.includes('pole') || q.includes('leaning') || q.includes('khambha') || q.includes('खंभा')) {
    return 'damaged_pole';
  }
  return 'broken_wire';
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // 1. Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'cirkitshield-api' });
  });

  // 2. Server-side Gemini AI Hazard Photo Triage (NEVER judges if a wire is live)
  app.post('/api/ai/triage-photo', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, city, zone } = req.body as {
        imageDataUrl?: string;
        city?: string;
        zone?: string;
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'Missing imageDataUrl payload.' });
        return;
      }

      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({
          error: 'Image must be a base64 encoded data URL (JPEG/PNG/WebP).',
        });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];

      if (base64Data.length > 3_000_000) {
        res.status(413).json({ error: 'Image size exceeds safe triage limit.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.json({
          aiAvailable: false,
          suggestedCategory: 'broken_wire',
          suggestedSeverity: 'high',
          isElectricalHazard: true,
          isBlurryOrUnclear: false,
          qualityWarning: '',
          confidence: 'medium',
          safetyAdviceEn:
            'AI preview key not set on server. Please verify category manually and stay 10m+ away from all wires or flooded poles.',
          safetyAdviceHi:
            'सर्वर AI कुंजी सेट नहीं है। कृपया श्रेणी स्वयं चुनें और किसी भी तार या जलभराव वाले खंभे से 10 मीटर से अधिक दूर रहें।',
        });
        return;
      }

      const prompt = `You are a civic electrical hazard photo triage assistant for CIRKITSHIELD (India, location: ${city || 'India'}, ${zone || 'urban street'}).
Inspect this citizen photo carefully and suggest the visible hazard category and urgency for an Operations Admin to confirm.

STRICT SAFETY RULES (MANDATORY):
1. NEVER state, claim, guess, or speculate whether any wire, pole, or equipment is electrically "live", "energized", "dead", "switched off", or "safe to touch".
2. In your safetyAdviceEn and safetyAdviceHi fields, ALWAYS remind citizens to treat any damaged electrical infrastructure as energized and stay 10-15 meters away.
3. If the photo is blurry, dark, unreadable, or clearly does NOT show any outdoor street/electrical equipment (e.g., selfie, food, blank screen, indoor desk), set isBlurryOrUnclear or isElectricalHazard accordingly and provide a polite qualityWarning.

Categories allowed:
- broken_wire (broken/snapped/low hanging overhead wire)
- transformer_fault (transformer smoke, oil leak, open gate, burnt bushing)
- waterlogging_electrical (standing rainwater/puddle near pole, feeder pillar, junction box)
- exposed_sparking_cable (open junction panel, frayed cable, sparking box)
- damaged_pole (leaning/cracked concrete or steel electrical pole)`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isElectricalHazard: { type: Type.BOOLEAN },
              isBlurryOrUnclear: { type: Type.BOOLEAN },
              suggestedCategory: {
                type: Type.STRING,
                enum: [
                  'broken_wire',
                  'transformer_fault',
                  'waterlogging_electrical',
                  'exposed_sparking_cable',
                  'damaged_pole',
                ],
              },
              suggestedSeverity: {
                type: Type.STRING,
                enum: ['critical', 'high', 'medium', 'low'],
              },
              confidence: {
                type: Type.STRING,
                enum: ['high', 'medium', 'low'],
              },
              qualityWarning: { type: Type.STRING },
              safetyAdviceEn: { type: Type.STRING },
              safetyAdviceHi: { type: Type.STRING },
            },
            required: [
              'isElectricalHazard',
              'isBlurryOrUnclear',
              'suggestedCategory',
              'suggestedSeverity',
              'confidence',
              'safetyAdviceEn',
              'safetyAdviceHi',
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      res.json({
        aiAvailable: true,
        ...parsed,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Gemini photo triage error:', error);
      res.status(500).json({
        error: 'Unable to run AI photo triage right now. Please select the category manually.',
      });
    }
  });

  // 2b. Server-side Gemini Audio Transcription fallback for accessible voice reporting
  app.post('/api/ai/transcribe-voice', async (req: Request, res: Response) => {
    try {
      const { audioDataUrl, lang } = req.body as {
        audioDataUrl?: string;
        lang?: 'en' | 'hi';
      };

      if (!audioDataUrl || typeof audioDataUrl !== 'string') {
        res.status(400).json({ error: 'Missing audioDataUrl payload.' });
        return;
      }

      const match = audioDataUrl.match(/^data:(audio\/[a-zA-Z0-9.+_-]+)(?:;[^,]*)?;base64,(.+)$/);
      if (!match) {
        res.status(400).json({
          error: 'Audio must be a base64 encoded data URL (webm, mp3, wav, ogg, m4a).',
        });
        return;
      }

      const mimeType = match[1];
      const base64Audio = match[2];
      if (base64Audio.length > 6_000_000) {
        res.status(413).json({ error: 'Audio recording exceeds size limit (please keep under 45 seconds).' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Server Gemini API key is not configured for audio transcription.',
        });
        return;
      }

      const languageHint =
        lang === 'hi'
          ? 'The speaker may speak Hindi, Hinglish, or English about an urban electrical street hazard. Transcribe accurately in the spoken script (Devanagari Hindi or clear English) without adding commentary.'
          : 'The speaker is describing an urban electrical street hazard in English, Hindi, or Hinglish. Transcribe their exact words cleanly without adding commentary.';

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
            {
              text: `${languageHint} Output only the transcribed description text.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'No clear speech detected in the recording. Please speak closer to the mic or type below.',
        });
        return;
      }

      res.json({ ok: true, transcript });
    } catch (error) {
      console.error('Gemini voice transcription error:', error);
      res.status(500).json({
        error: 'Unable to transcribe audio right now. Please type or use quick hazard phrases.',
      });
    }
  });

  // 3. Weather-linked Monsoon & Waterlogging Electrical Risk Forecast (Open-Meteo, keyless)
  app.get('/api/weather', async (req: Request, res: Response) => {
    try {
      const lat = Number(req.query.lat ?? 21.1938);
      const lng = Number(req.query.lng ?? 81.3509);
      const city = String(req.query.city ?? 'Bhilai');

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({ error: 'Invalid coordinates.' });
        return;
      }

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
        4
      )}&longitude=${lng.toFixed(
        4
      )}&current=temperature_2m,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation_probability,rain&forecast_days=1&timezone=Asia%2FKolkata`;

      const weatherRes = await fetch(url);
      if (!weatherRes.ok) {
        throw new Error(`Open-Meteo HTTP ${weatherRes.status}`);
      }
      const data = (await weatherRes.json()) as {
        current?: {
          temperature_2m?: number;
          precipitation?: number;
          rain?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
        hourly?: {
          precipitation_probability?: number[];
          rain?: number[];
        };
      };

      const currentRain = Number(data.current?.rain ?? data.current?.precipitation ?? 0);
      const windSpeed = Number(data.current?.wind_speed_10m ?? 0);
      const probs = data.hourly?.precipitation_probability ?? [];
      const maxRainProb = probs.length > 0 ? Math.max(...probs) : 0;
      const code = Number(data.current?.weather_code ?? 0);

      let riskLevel: 'low' | 'elevated' | 'high' = 'low';
      if (currentRain >= 2 || maxRainProb >= 70 || windSpeed >= 35 || code >= 80) {
        riskLevel = 'high';
      } else if (currentRain > 0 || maxRainProb >= 35 || windSpeed >= 22 || code >= 51) {
        riskLevel = 'elevated';
      }

      const advisoryEn =
        riskLevel === 'high'
          ? `Rain / gust alert in ${city} (${maxRainProb}% peak rain chance, wind ${windSpeed} km/h). Avoid puddles near feeder pillars & low-lying poles.`
          : riskLevel === 'elevated'
            ? `Moderate moisture/wind forecast in ${city} (${maxRainProb}% rain chance). Inspect waterlogging-prone electrical boxes early.`
            : `Clear weather window in ${city} (${data.current?.temperature_2m ?? '--'}°C, ${maxRainProb}% rain chance). Standard dry-condition grid patrols apply.`;

      const advisoryHi =
        riskLevel === 'high'
          ? `${city} में बारिश/तेज हवा की चेतावनी (${maxRainProb}% वर्षा संभावना)। फीडर पिलर और खंभों के पास जलभराव से 10m+ दूर रहें।`
          : riskLevel === 'elevated'
            ? `${city} में हल्की बारिश/हवा की संभावना (${maxRainProb}%)। निचले इलाकों के बिजली बॉक्स की सतर्क निगरानी करें।`
            : `${city} में मौसम साफ है (${data.current?.temperature_2m ?? '--'}°C, वर्षा संभावना ${maxRainProb}%)। सामान्य सुरक्षा जांच जारी रखें।`;

      res.json({
        city,
        temperatureC: data.current?.temperature_2m ?? null,
        currentRainMm: currentRain,
        windSpeedKmh: windSpeed,
        maxRainProbabilityPct: maxRainProb,
        riskLevel,
        advisoryEn,
        advisoryHi,
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Weather forecast lookup error:', error);
      res.status(502).json({ error: 'Weather forecast temporarily unavailable.' });
    }
  });

  // 4. PII-Free Public Open-Data API for Researchers & NGOs
  app.post('/api/public/sync-snapshot', (req: Request, res: Response) => {
    const items = Array.isArray(req.body?.hazards) ? req.body.hazards : [];
    if (items.length > 0 && items.length <= 200) {
      openDataHazardsCache = items.map((item: Record<string, unknown>) => ({
        trackingCode: String(item.trackingCode ?? ''),
        category: (item.category as HazardCategory) ?? 'broken_wire',
        severity: String(item.severity ?? 'medium'),
        status: String(item.status ?? 'submitted'),
        state: String(item.state ?? ''),
        city: String(item.city ?? ''),
        zone: String(item.zone ?? ''),
        landmark: String(item.landmark ?? ''),
        assetId: item.assetId ? String(item.assetId) : undefined,
        lat: Number(Number(item.lat ?? 0).toFixed(3)),
        lng: Number(Number(item.lng ?? 0).toFixed(3)),
        duplicateConfirmations: Number(item.duplicateConfirmations ?? 0),
        estimatedResolutionTime: item.estimatedResolutionTime
          ? String(item.estimatedResolutionTime)
          : undefined,
        reportedAt: String(item.reportedAt ?? ''),
        updatedAt: String(item.updatedAt ?? ''),
        citizenPiiProtected: true as const,
      }));
    }
    res.json({ synced: openDataHazardsCache.length });
  });

  app.get('/api/public/hazards', (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const cityFilter = String(req.query.city ?? '').trim().toLowerCase();
    const categoryFilter = String(req.query.category ?? '').trim().toLowerCase();
    const statusFilter = String(req.query.status ?? '').trim().toLowerCase();

    const filtered = openDataHazardsCache.filter((h) => {
      if (cityFilter && h.city.toLowerCase() !== cityFilter) return false;
      if (categoryFilter && h.category.toLowerCase() !== categoryFilter) return false;
      if (statusFilter && h.status.toLowerCase() !== statusFilter) return false;
      return true;
    });

    res.json({
      schemaVersion: '1.0',
      license: 'CC-BY-4.0 (Civic Safety Open Data, PII-Free)',
      generatedAt: new Date().toISOString(),
      totalCount: filtered.length,
      hazards: filtered,
      whatsappIntakeQueueCount: whatsappIntakeQueue.length,
    });
  });

  // 5. Real Alert Delivery Relay (Telegram Bot optional channel + status)
  app.post('/api/alerts/dispatch', async (req: Request, res: Response) => {
    const { title, message, city, zone, trackingCode } = req.body as {
      title?: string;
      message?: string;
      city?: string;
      zone?: string;
      trackingCode?: string;
    };

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!botToken || !chatId) {
      res.json({
        ok: true,
        telegramConfigured: false,
        telegramDelivered: false,
        info: 'Browser Web Notification & Live Alert Box active. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on server for Telegram channel push.',
      });
      return;
    }

    try {
      const text = `⚡ CIRKITSHIELD Alert (${trackingCode || 'NEW'})\n📍 ${zone || ''}, ${city || ''}\n${title || ''}\n\n${message || ''}\n\nSafety Rule: Treat every damaged wire as live. Keep 10m+ clear.`;
      const tgRes = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
          }),
        }
      );

      res.json({
        ok: true,
        telegramConfigured: true,
        telegramDelivered: tgRes.ok,
      });
    } catch (error) {
      console.error('Telegram alert relay error:', error);
      res.json({
        ok: true,
        telegramConfigured: true,
        telegramDelivered: false,
      });
    }
  });

  // 6. WhatsApp Bot Intake Webhook (Twilio / Meta Cloud API compatible, PII-masked)
  app.post('/api/whatsapp/webhook', (req: Request, res: Response) => {
    const bodyText = String(req.body?.Body ?? req.body?.text ?? '').trim();
    const rawSender = String(req.body?.From ?? req.body?.waId ?? 'anonymous');
    const city = String(req.body?.City ?? req.body?.FromCity ?? 'Bhilai').trim() || 'Bhilai';
    const zone = String(req.body?.Zone ?? 'Civic Centre & Sector 1').trim();
    const landmark = String(req.body?.Landmark ?? bodyText.slice(0, 80) ?? 'Reported via WhatsApp').trim();

    if (!bodyText || bodyText.length < 5) {
      res.status(400).json({
        error: 'Include hazard details & landmark (min 5 characters). Example: "Broken wire near Supela Market gate"',
      });
      return;
    }

    const senderHash = crypto
      .createHash('sha256')
      .update(rawSender)
      .digest('hex')
      .slice(0, 12);
    const trackingCode = `CS-WA-${String(1000 + whatsappIntakeQueue.length + 1)}`;
    const category = detectCategoryFromText(bodyText);

    const record = {
      id: `wa-${Date.now()}`,
      trackingCode,
      category,
      city,
      zone,
      landmark,
      description: bodyText.slice(0, 400),
      receivedAt: new Date().toISOString(),
      senderHash,
    };
    whatsappIntakeQueue.unshift(record);
    if (whatsappIntakeQueue.length > 50) whatsappIntakeQueue.pop();

    res.json({
      ok: true,
      trackingCode,
      detectedCategory: category,
      replyText: `CIRKITSHIELD: Report ${trackingCode} logged for ${city} (${zone}). CRITICAL: Stay 10m+ away and treat all wires as energized. Emergency helpline: 112.`,
    });
  });

  app.get('/api/whatsapp/queue', (_req: Request, res: Response) => {
    res.json({ items: whatsappIntakeQueue });
  });

  // Vite Dev Middleware or Static Production Hosting
  if (!IS_PROD) {
    process.env.DISABLE_HMR ??= 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const code = result.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = { connect: async () => {}, disconnect: async () => {}, send: async () => {} };'
          );
          res
            .status(200)
            .set({
              'Content-Type': 'text/javascript',
              'Cache-Control': 'no-cache',
            })
            .send(code);
          return;
        }
      } catch {
        // Fallback to Vite's default middleware if transformRequest fails
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CIRKITSHIELD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
