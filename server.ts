import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MODELS = new Set([
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image-preview',
]);
const ALLOWED_SIZES = new Set(['1K', '2K', '4K']);
const ALLOWED_ASPECTS = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);

interface ForgeRequestBody {
  prompt?: string;
  model?: string;
  imageSize?: string;
  aspectRatio?: string;
  sourceImageDataUrl?: string | null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err as {
    status?: number;
    code?: number;
    message?: string;
  };
  const msg = raw?.message ?? 'Image generation failed.';
  const status =
    typeof raw?.status === 'number'
      ? raw.status
      : typeof raw?.code === 'number' && raw.code >= 400 && raw.code < 600
        ? raw.code
        : 500;

  if (status === 403 || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'Permission denied. Check your GEMINI_API_KEY in Settings > Secrets and ensure a paid billing key is selected for image generation.',
    };
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Quota exhausted for this model. Select a paid API key in Settings > Secrets to generate images.',
    };
  }
  if (status === 400 || msg.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: `Invalid request or API key: ${msg}`,
    };
  }
  return { status, message: msg };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.post('/api/images/forge', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ForgeRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const model =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : 'gemini-nano-banana-2.1';
    const imageSize =
      typeof body.imageSize === 'string' && ALLOWED_SIZES.has(body.imageSize)
        ? body.imageSize
        : '1K';
    const aspectRatio =
      typeof body.aspectRatio === 'string' && ALLOWED_ASPECTS.has(body.aspectRatio)
        ? body.aspectRatio
        : '1:1';

    if (!prompt) {
      res.status(400).json({ error: 'Please enter a prompt describing the image to create or edit.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        error:
          'No GEMINI_API_KEY is configured. Select a paid API key in Settings > Secrets to use Arcane Forge image generation.',
      });
      return;
    }

    const parts: Array<
      { text: string } | { inlineData: { data: string; mimeType: string } }
    > = [];

    if (typeof body.sourceImageDataUrl === 'string' && body.sourceImageDataUrl.trim()) {
      const parsed = parseDataUrl(body.sourceImageDataUrl);
      if (!parsed) {
        res.status(400).json({
          error: 'Reference image must be a valid PNG, JPEG, or WebP data URL.',
        });
        return;
      }
      parts.push({
        inlineData: {
          data: parsed.data,
          mimeType: parsed.mimeType,
        },
      });
    }

    parts.push({ text: prompt });

    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize,
          },
        },
      });

      let imageDataUrl = '';
      let mimeType = 'image/png';
      const captions: string[] = [];

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          mimeType = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mimeType};base64,${part.inlineData.data}`;
        } else if (part.text) {
          captions.push(part.text);
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          error:
            captions.join(' ').trim() ||
            'The model responded without an image asset. Try refining your prompt.',
        });
        return;
      }

      res.json({
        imageDataUrl,
        mimeType,
        caption: captions.join(' ').trim(),
        model,
        imageSize,
        aspectRatio,
      });
    } catch (err) {
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const server = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server },
        allowedHosts: true,
        watch: hmrDisabled ? null : {},
      },
      plugins: hmrDisabled
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              enforce: 'pre' as const,
              transform(code: string, id: string) {
                const cleanId = id.split('?')[0].replace(/\\/g, '/');
                if (!cleanId.endsWith('/vite/dist/client/client.mjs')) {
                  return null;
                }
                const transportRe =
                  /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/;
                if (transportRe.test(code)) {
                  return {
                    code: code.replace(
                      transportRe,
                      'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });',
                    ),
                    map: null,
                  };
                }
                if (code.includes('transport.connect(createHMRHandler(handleMessage));')) {
                  return {
                    code: code.replace(
                      'transport.connect(createHMRHandler(handleMessage));',
                      '/* HMR disabled */',
                    ),
                    map: null,
                  };
                }
                return null;
              },
            },
          ]
        : [],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        etag: true,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Dota Defense TD server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
