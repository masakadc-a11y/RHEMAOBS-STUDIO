import express from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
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

// Shared live overlay state for OBS Browser Source synchronization
interface OverlayVersePayload {
  reference: string;
  translation: string;
  text: string;
  themeLabel?: string;
}

interface OverlaySermonPoint {
  title: string;
  subtitle: string;
}

interface OverlayBroadcastState {
  updatedAt: number;
  mode: 'hidden' | 'lower-third' | 'full-scripture' | 'sermon-point';
  style: 'sanctuary-dark' | 'alabaster-light' | 'translucent-glass' | 'chroma-green';
  fontScale: 'compact' | 'standard' | 'large';
  verse: OverlayVersePayload | null;
  sermonPoint: OverlaySermonPoint | null;
  activeSceneId: string;
  activeSceneName: string;
  backdropImage: string;
  showBackdropInOverlay: boolean;
  sources?: unknown[];
  colorFilter?: {
    brightness: number;
    contrast: number;
    saturate: number;
    warmth: number;
  };
  transition?: {
    type: string;
    durationMs: number;
  };
}

let currentOverlayState: OverlayBroadcastState = {
  updatedAt: Date.now(),
  mode: 'lower-third',
  style: 'sanctuary-dark',
  fontScale: 'standard',
  verse: {
    reference: 'John 1:1-5',
    translation: 'WEB',
    text: 'In the beginning was the Word, and the Word was with God, and the Word was God. The same was in the beginning with God. All things were made through him. Without him, nothing was made that has been made.',
    themeLabel: 'The Eternal Word',
  },
  sermonPoint: {
    title: 'Walking in the Light of the Word',
    subtitle: 'Sunday Morning Teaching · RhemaOBS Studio',
  },
  activeSceneId: 'scene-sanctuary',
  activeSceneName: 'Sanctuary Main Cam',
  backdropImage: '/src/assets/images/sanctuary_stage_backdrop_1796306107320.jpg',
  showBackdropInOverlay: false,
};

const sseClients = new Set<express.Response>();

function broadcastOverlayUpdate() {
  const payload = `data: ${JSON.stringify(currentOverlayState)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function handleGeminiError(err: unknown, res: express.Response) {
  console.error('Gemini API error:', err);
  const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
  const status = message.includes('GEMINI_API_KEY')
    ? 500
    : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') || message.includes('PERMISSION_DENIED')
        ? 403
        : 500;
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Live OBS Browser Source state endpoints
  app.get('/api/overlay/state', (_req, res) => {
    res.json(currentOverlayState);
  });

  app.post('/api/overlay/state', (req, res) => {
    currentOverlayState = {
      ...currentOverlayState,
      ...req.body,
      updatedAt: Date.now(),
    };
    broadcastOverlayUpdate();
    res.json(currentOverlayState);
  });

  app.get('/api/overlay/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify(currentOverlayState)}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Rhema AI: Scripture lookup (book/chapter/verse or topical search)
  app.post('/api/rhema/lookup', async (req, res) => {
    try {
      const { query, translation = 'KJV' } = req.body as {
        query?: string;
        translation?: string;
      };
      if (!query || !query.trim()) {
        res.status(400).json({ error: 'Please provide a scripture reference or topic query.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Retrieve the requested Bible passage or best matching passage for: "${query.trim()}" in the ${translation} translation.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are Rhema AI Bible, a precise biblical scholarship and church projection engine. Return accurate Bible verses formatted cleanly for live broadcast slides. If the user provides a chapter or reference like "Psalm 23" or "Romans 8:28-30" or a topic like "peace in anxiety", return the exact verses cleanly numbered.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reference: { type: Type.STRING, description: 'Canonical reference, e.g. John 3:16-17' },
              book: { type: Type.STRING },
              chapter: { type: Type.INTEGER },
              translation: { type: Type.STRING },
              themeLabel: { type: Type.STRING, description: 'Short 2-5 word thematic title for broadcast slides' },
              summary: { type: Type.STRING, description: 'One concise sentence summarizing the passage context' },
              verses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    text: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Rhema AI: Real-time Sermon Speech / Transcript Verse Detector
  app.post('/api/rhema/detect', async (req, res) => {
    try {
      const { transcript, translation = 'KJV' } = req.body as {
        transcript?: string;
        translation?: string;
      };
      if (!transcript || !transcript.trim()) {
        res.status(400).json({ error: 'Transcript text is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Analyze this live sermon or teaching transcript excerpt and identify up to 4 Bible passages being explicitly cited, quoted, paraphrased, or alluded to. Provide exact verse text in ${translation}.\n\nTranscript:\n"${transcript.trim()}"`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are Rhema AI Live Listener for broadcast church operators. Detect scripture references, direct quotes, and clear biblical allusions from spoken teaching so media operators can cue them to OBS in one click.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    reference: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    matchType: {
                      type: Type.STRING,
                      description: 'Must be one of: explicit, quote, allusion',
                    },
                    cuePhrase: {
                      type: Type.STRING,
                      description: 'Short phrase from the transcript that triggered this match',
                    },
                    themeLabel: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"detections":[]}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Rhema AI: Exegesis, Original Languages & Cross-References
  app.post('/api/rhema/study', async (req, res) => {
    try {
      const { reference, verseText, translation = 'KJV' } = req.body as {
        reference?: string;
        verseText?: string;
        translation?: string;
      };
      if (!reference) {
        res.status(400).json({ error: 'Scripture reference is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Provide concise pastoral and exegetical study notes for ${reference} (${translation}): "${verseText ?? ''}". Include 3 original Greek/Hebrew key words, historical context, 4 cross-references, and 3 concise broadcast sermon callout points.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are Rhema AI Biblical Scholar. Produce crisp, historically grounded, pastoral exegesis suitable for sermon preparation and live Bible study.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              historicalContext: { type: Type.STRING },
              keyWords: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    transliteration: { type: Type.STRING },
                    language: { type: Type.STRING },
                    meaning: { type: Type.STRING },
                  },
                },
              },
              crossReferences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    reference: { type: Type.STRING },
                    connection: { type: Type.STRING },
                  },
                },
              },
              sermonPoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Rhema AI: Interactive Study Assistant Chat
  app.post('/api/rhema/chat', async (req, res) => {
    try {
      const { message, activeReference, activeText } = req.body as {
        message?: string;
        activeReference?: string;
        activeText?: string;
      };
      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Question cannot be empty.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Current active passage in studio: ${activeReference ?? 'None'} — "${activeText ?? ''}"\n\nUser question: ${message.trim()}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are Rhema AI, an insightful biblical study companion integrated into a church broadcast studio. Answer clearly, concisely, and pastorally with scriptural citations.',
        },
      });

      res.json({ reply: response.text ?? '' });
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // Vite dev middleware vs production static serve
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RhemaOBS Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
