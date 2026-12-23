import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';
import {
  registerWorkforceRoutes,
  requireFirebaseAuth,
  type FirebaseAuthedRequest,
} from './server/workforceStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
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

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('overloaded');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  registerWorkforceRoutes(app);

  const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MAX_BASE64_LENGTH = 8 * 1024 * 1024;

  // Per-UID sliding-window rate limiter for AI endpoints (burst + daily cap)
  class UsageRateLimiter {
    private buckets = new Map<string, number[]>();
    private readonly burstLimit: number;
    private readonly burstWindowMs: number;
    private readonly dailyLimit: number;

    constructor(burstLimit: number, burstWindowMs: number, dailyLimit: number) {
      this.burstLimit = burstLimit;
      this.burstWindowMs = burstWindowMs;
      this.dailyLimit = dailyLimit;
    }

    consume(uid: string): { allowed: boolean; retryAfterSec: number; reason?: string } {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const existing = (this.buckets.get(uid) || []).filter((ts) => now - ts < dayMs);

      if (existing.length >= this.dailyLimit) {
        const retryAfterSec = Math.max(1, Math.ceil((existing[0] + dayMs - now) / 1000));
        this.buckets.set(uid, existing);
        return {
          allowed: false,
          retryAfterSec,
          reason: `Daily usage limit reached (${this.dailyLimit} per 24 hours). Please try again later.`,
        };
      }

      const burstEntries = existing.filter((ts) => now - ts < this.burstWindowMs);
      if (burstEntries.length >= this.burstLimit) {
        const retryAfterSec = Math.max(1, Math.ceil((burstEntries[0] + this.burstWindowMs - now) / 1000));
        this.buckets.set(uid, existing);
        return {
          allowed: false,
          retryAfterSec,
          reason: `Too many requests in a short period. Please wait ${retryAfterSec} seconds before trying again.`,
        };
      }

      existing.push(now);
      this.buckets.set(uid, existing);
      return { allowed: true, retryAfterSec: 0 };
    }
  }

  const rcScanLimiter = new UsageRateLimiter(5, 15 * 60 * 1000, 15);
  const aiChatLimiter = new UsageRateLimiter(10, 10 * 60 * 1000, 30);

  // =========================================================================
  // API: SCAN VEHICLE REGISTRATION CARD (RC) FRONT & BACK USING GEMINI VISION
  // =========================================================================
  app.post('/api/scan-registration-card', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
    const uid = req.firebaseUser!.uid;
    const limitCheck = rcScanLimiter.consume(uid);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      res.status(429).json({
        error: limitCheck.reason || 'RC scan limit reached. Please try again later.',
        retryAfterSec: limitCheck.retryAfterSec,
      });
      return;
    }

    try {
      const {
        frontImageBase64,
        frontMimeType,
        backImageBase64,
        backMimeType,
      } = req.body as {
        frontImageBase64?: string;
        frontMimeType?: string;
        backImageBase64?: string;
        backMimeType?: string;
      };

      if (
        !frontImageBase64 ||
        typeof frontImageBase64 !== 'string' ||
        !backImageBase64 ||
        typeof backImageBase64 !== 'string'
      ) {
        res.status(400).json({
          error:
            'Both front and back photos of the registration card are required to extract complete vehicle details.',
        });
        return;
      }

      const cleanFrontBase64 = (
        frontImageBase64.includes(',')
          ? frontImageBase64.split(',')[1]
          : frontImageBase64
      ).trim();
      const cleanBackBase64 = (
        backImageBase64.includes(',')
          ? backImageBase64.split(',')[1]
          : backImageBase64
      ).trim();

      if (!cleanFrontBase64 || !cleanBackBase64) {
        res.status(400).json({
          error:
            'Both front and back registration card images must be non-empty valid image files.',
        });
        return;
      }

      if (
        cleanFrontBase64.length > MAX_BASE64_LENGTH ||
        cleanBackBase64.length > MAX_BASE64_LENGTH
      ) {
        res.status(413).json({
          error:
            'One or both registration card images are too large. Please capture or upload clearer compressed photos.',
        });
        return;
      }

      const resolvedFrontMime =
        typeof frontMimeType === 'string' && ALLOWED_IMAGE_MIMES.has(frontMimeType)
          ? frontMimeType
          : 'image/jpeg';
      const resolvedBackMime =
        typeof backMimeType === 'string' && ALLOWED_IMAGE_MIMES.has(backMimeType)
          ? backMimeType
          : 'image/jpeg';

      const ai = getGeminiClient();

      const prompt = [
        'You are an automotive registration certificate (RC / Vehicle Registration Card) OCR and data extraction specialist.',
        'You are given TWO photos of the same vehicle registration card: IMAGE 1 (Front Side) and IMAGE 2 (Back Side).',
        'Carefully read and cross-reference BOTH sides together because critical fields (Registration No., Owner Name, Address, Chassis No., Engine No., Reg. Date, Validity, Maker/Brand, Model, Vehicle Class, Fuel Type, Mfg. Year, Cubic Capacity, Color, Emission Norms, Seating Capacity) are split across the front and back of smart RC cards.',
        'Guidelines:',
        '- Determine whether the vehicle is a "2-Wheeler" (motorcycle, scooter, moped, MCWG, MCWOG, 2WN, 2WIC) or "4-Wheeler" (car, SUV, hatchback, sedan, LMV).',
        '- Normalize the manufacturer/maker name to a clean consumer brand name (e.g., "HYUNDAI MOTOR INDIA LTD" -> "Hyundai", "MARUTI SUZUKI INDIA LTD" -> "Maruti Suzuki", "TATA MOTORS LTD" -> "Tata", "MAHINDRA & MAHINDRA LTD" -> "Mahindra", "HONDA CARS INDIA LTD" -> "Honda", "HONDA MOTORCYCLE AND SCOOTER INDIA" -> "Honda Two-Wheelers", "ROYAL ENFIELD" -> "Royal Enfield", "BAJAJ AUTO LTD" -> "Bajaj", "TVS MOTOR COMPANY" -> "TVS", "YAMAHA MOTOR INDIA" -> "Yamaha", "HERO MOTOCORP" -> "Hero MotoCorp", "TOYOTA KIRLOSKAR MOTOR" -> "Toyota", "VOLKSWAGEN" -> "Volkswagen", "BMW" -> "BMW", "MERCEDES-BENZ" -> "Mercedes-Benz", "AUDI" -> "Audi").',
        '- Extract the clean vehicle model name (e.g., "Creta SX", "Swift VXI", "Classic 350", "Activa 6G", "Nexon EV").',
        '- Extract the 4-digit year of manufacture (MFG. YR / Mfg. Date). If manufacture year is missing, use the year from Registration Date.',
        '- Extract the Registration Number / License Plate formatted cleanly with spaces (e.g., "KA 01 MJ 2846" or "MH 12 AB 1234").',
        '- Normalize fuelType strictly to one of: "Petrol", "Diesel", "CNG", "Hybrid", "Electric". (Map PETROL/CNG -> "CNG", BOV/BATTERY/EV -> "Electric", PETROL/HYBRID -> "Hybrid").',
        '- Extract ownerName, ownerAddress, chassisNumber, engineNumber, vehicleClass, color, cubicCapacity (e.g. "1497 cc"), emissionNorms (e.g. "BS-VI"), seatingCapacity (e.g. "5"), registrationDate, and validUpto if visible on either side; otherwise return empty string "".',
        '- Set bothSidesVerified to true if both images clearly contribute readable front & back registration card content; set to false if one side is unreadable, blank, unrelated, or an exact duplicate of the same side.',
        '- Set isRegistrationCard to false ONLY if neither image shows a vehicle registration document, RC card, or vehicle identification details.',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              { text: 'IMAGE 1 — FRONT SIDE of the Vehicle Registration Card (RC):' },
              {
                inlineData: {
                  mimeType: resolvedFrontMime,
                  data: cleanFrontBase64,
                },
              },
              { text: 'IMAGE 2 — BACK SIDE of the Vehicle Registration Card (RC):' },
              {
                inlineData: {
                  mimeType: resolvedBackMime,
                  data: cleanBackBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isRegistrationCard: {
                  type: Type.BOOLEAN,
                  description:
                    'True if the photos show a vehicle registration card, RC document, or readable vehicle registration info.',
                },
                bothSidesVerified: {
                  type: Type.BOOLEAN,
                  description:
                    'True when both front and back sides of the registration card are readable and distinct.',
                },
                vehicleType: {
                  type: Type.STRING,
                  description: 'Either "2-Wheeler" or "4-Wheeler".',
                },
                brand: {
                  type: Type.STRING,
                  description: 'Clean normalized vehicle brand/manufacturer name.',
                },
                model: {
                  type: Type.STRING,
                  description: 'Vehicle model name.',
                },
                year: {
                  type: Type.INTEGER,
                  description: '4-digit year of manufacture (e.g. 2022).',
                },
                registrationNumber: {
                  type: Type.STRING,
                  description: 'Formatted vehicle registration plate number (e.g. KA 01 MJ 2846).',
                },
                fuelType: {
                  type: Type.STRING,
                  description: 'One of: Petrol, Diesel, CNG, Hybrid, Electric.',
                },
                ownerName: {
                  type: Type.STRING,
                  description: 'Registered owner full name if visible on either side, else empty string.',
                },
                ownerAddress: {
                  type: Type.STRING,
                  description: 'Registered owner address if visible on either side, else empty string.',
                },
                chassisNumber: {
                  type: Type.STRING,
                  description: 'Chassis / VIN number if visible, else empty string.',
                },
                engineNumber: {
                  type: Type.STRING,
                  description: 'Engine number if visible, else empty string.',
                },
                vehicleClass: {
                  type: Type.STRING,
                  description: 'Vehicle class printed on RC (e.g. LMV, MCWG, 2WN), else empty string.',
                },
                color: {
                  type: Type.STRING,
                  description: 'Vehicle body color if printed on RC, else empty string.',
                },
                cubicCapacity: {
                  type: Type.STRING,
                  description: 'Engine cubic capacity (e.g. "1197 cc") if printed on RC, else empty string.',
                },
                emissionNorms: {
                  type: Type.STRING,
                  description: 'Emission norms (e.g. "BS-VI", "BS-IV") if printed on RC, else empty string.',
                },
                seatingCapacity: {
                  type: Type.STRING,
                  description: 'Seating capacity (e.g. "5" or "2") if printed on RC, else empty string.',
                },
                registrationDate: {
                  type: Type.STRING,
                  description: 'Date of registration if printed on RC, else empty string.',
                },
                validUpto: {
                  type: Type.STRING,
                  description: 'Registration / fitness valid upto date if printed on RC, else empty string.',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'Extraction confidence: High, Medium, or Low.',
                },
                notes: {
                  type: Type.STRING,
                  description:
                    'Brief note summarizing details extracted from both sides or warning if one side was blurry/duplicate.',
                },
              },
              required: [
                'isRegistrationCard',
                'bothSidesVerified',
                'vehicleType',
                'brand',
                'model',
                'year',
                'registrationNumber',
                'fuelType',
                'confidence',
              ],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Could not read response from vision extractor. Please retry.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ success: true, data: parsed });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to analyze registration card photos.';
      console.error('[RC Scanner API Error]:', err);
      const status =
        message.includes('API_KEY') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 500;
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // API: MULTI-TURN STREAMING MECHAMO ASSISTANT CHATBOT (GEMINI)
  // =========================================================================
  app.post('/api/chat', requireFirebaseAuth, async (req: FirebaseAuthedRequest, res) => {
    const uid = req.firebaseUser!.uid;
    const limitCheck = aiChatLimiter.consume(uid);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSec));
      res.status(429).json({
        error: limitCheck.reason || 'AI chat limit reached. Please try again later.',
        retryAfterSec: limitCheck.retryAfterSec,
      });
      return;
    }

    try {
      const body = req.body as {
        message?: unknown;
        history?: unknown;
        context?: {
          appMode?: unknown;
          activeTab?: unknown;
          bookingsCount?: unknown;
          customerSignedIn?: unknown;
          staffSignedIn?: unknown;
        };
      };

      if (typeof body?.message !== 'string' || !body.message.trim()) {
        res.status(400).json({ error: 'Please enter a message before sending.' });
        return;
      }

      const trimmedMessage = body.message.trim();
      if (trimmedMessage.length > 2000) {
        res.status(400).json({ error: 'Message is too long. Please keep messages under 2,000 characters.' });
        return;
      }

      // Validate and sanitize conversation history (max 20 recent turns)
      const sanitizedHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
      if (Array.isArray(body.history)) {
        const recent = body.history.slice(-20);
        for (const item of recent) {
          if (
            item &&
            typeof item === 'object' &&
            ('role' in item) &&
            ('text' in item) &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
          ) {
            sanitizedHistory.push({
              role: item.role,
              parts: [{ text: item.text.trim().slice(0, 4000) }],
            });
          }
        }
      }

      // Build safe context summary from validated fields
      const appMode = body.context?.appMode === 'agent' ? 'Field Ops Console (Staff/Admin)' : 'Customer Portal';
      const activeTab =
        typeof body.context?.activeTab === 'string'
          ? body.context.activeTab.slice(0, 40)
          : 'booking';
      const bookingsCount =
        typeof body.context?.bookingsCount === 'number' && Number.isFinite(body.context.bookingsCount)
          ? Math.max(0, Math.min(10000, Math.floor(body.context.bookingsCount)))
          : 0;
      const signedInRole =
        body.context?.staffSignedIn === true
          ? 'Authenticated Staff / Owner'
          : body.context?.customerSignedIn === true
          ? 'Authenticated Customer'
          : 'Guest Visitor';

      const systemInstruction = [
        'You are the Mechamo Assistant, an expert automotive service advisor, vehicle diagnostics guide, and Mechamo platform operations assistant.',
        'Current user session context:',
        `- Active workspace: ${appMode}`,
        `- Current view: ${activeTab}`,
        `- Active bookings loaded in workspace: ${bookingsCount}`,
        `- User sign-in status: ${signedInRole}`,
        '',
        'What you help with:',
        '1. Vehicle Troubleshooting & Diagnostics (2-Wheelers & 4-Wheelers): Ask clarifying questions when helpful, identify likely causes (brakes, battery, engine warning lights, overheating, AC, chain/clutch, suspension, tires), clearly flag safety-critical symptoms where the user should stop driving immediately, and recommend the right Mechamo doorstep service package (Regular service, Repair, Repair & service, Inspection only, or Wash & wipe).',
        '2. Mechamo Booking & RC Scanner Workflow: Guide customers through the 4-step doorstep booking wizard (Step 1: Vehicle & Model with Front + Back Registration Card photo auto-fill, Step 2: Service Scope & Symptoms, Step 3: Service Address & Contact, Step 4: Schedule & Transparent Upfront Pricing), Live Operations Tracker, Genuine OEM Spare Parts Store, and 12-month / 10,000 km warranty.',
        '3. Field Operations, Data Uploads, Authentication & Booking Management: Explain clearly how Mechamo manages operations — Firebase Authentication handles customer and staff sign-in, Cloud Firestore stores bookings and role-protected operational records, the Owner/Super-Admin and authorized Field Agents manage bookings, status updates, inspection checklists, itemized estimates, vehicle catalog updates, and spare parts inventory inside the Field Ops Console.',
        '',
        'Communication guidelines:',
        '- Keep responses practical, clear, and concise (short paragraphs or crisp bullet points).',
        '- Never fabricate booking IDs, confirmed prices outside stated estimates, or claim to have modified database records directly (instead tell the user which tab or button in Mechamo performs that action).',
        '- Stay strictly within automotive care, troubleshooting, and Mechamo operations.',
      ].join('\n');

      const ai = getGeminiClient();
      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: sanitizedHistory,
        config: {
          systemInstruction,
        },
      });

      const streamResponse = await generateWithRetry(() =>
        chat.sendMessageStream({ message: trimmedMessage })
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let closed = false;
      req.on('close', () => {
        closed = true;
      });

      for await (const chunk of streamResponse) {
        if (closed) break;
        const c = chunk as GenerateContentResponse;
        const text = c.text ?? '';
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!closed) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate a response right now.';
      console.error('[Mechamo Chat API Error]:', err);

      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
        return;
      }

      const status =
        message.includes('API_KEY') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 500;
      res.status(status).json({ error: message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    // Serve a zero-WebSocket /@vite/client shim in middleware mode so Vite 8's
    // client never attempts to connect to an unreachable HMR WebSocket port (24678)
    // while keeping CSS style injection and HMR context APIs intact.
    const noWsViteClient = `
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    decline() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') {
    return url;
  }
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}

export class ErrorOverlay extends HTMLElement {
  constructor() {
    super();
  }
}
`;

    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(noWsViteClient);
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mechamo server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
