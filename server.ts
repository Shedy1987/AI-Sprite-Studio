import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Background, GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const ALLOWED_MODELS = new Set([
  'gemini-nano-banana-3',
  'gemini-3.1-flash-lite-image',
]);

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createClients(apiKey: string) {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 300_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const imageBetaAi = new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      timeout: 300_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return { ai, imageBetaAi };
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as { status?: number; message?: string; code?: string } | undefined;
  const rawMessage = anyErr?.message || 'Bilinmeyen Gemini API hatasÄ± oluÅŸtu.';
  const status = typeof anyErr?.status === 'number' && anyErr.status >= 400 && anyErr.status < 600
    ? anyErr.status
    : 500;

  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID') || status === 403) {
    return {
      status: 403,
      code: 'KEY_OR_PERMISSION_ERROR',
      message: 'API anahtarÄ± geÃ§ersiz veya gÃ¶rsel Ã¼retim yetkisi yok. Settings > Secrets panelinden Ã¼cretli bir Gemini API anahtarÄ± seÃ§in.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message: 'Kota aÅŸÄ±ldÄ± veya Ã¼cretsiz katman kÄ±sÄ±tlamasÄ±na ulaÅŸÄ±ldÄ±. GÃ¶rsel Ã¼retim modelleri iÃ§in faturalandÄ±rmalÄ± API anahtarÄ± gereklidir.',
    };
  }
  if (rawMessage.includes('billing') || rawMessage.includes('paid')) {
    return {
      status: 402,
      code: 'PAID_KEY_REQUIRED',
      message: 'Bu gÃ¶rsel Ã¼retim modeli faturalandÄ±rmasÄ± etkin bir Gemini API anahtarÄ± gerektirir.',
    };
  }
  return {
    status,
    code: anyErr?.code || 'UPSTREAM_ERROR',
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    const hasApiKey = Boolean(getConfiguredApiKey());
    res.json({ ok: true, hasApiKey });
  });

  app.post('/api/generate-sprite', async (req, res) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY tanÄ±mlÄ± deÄŸil. Settings > Secrets panelinden Ã¼cretli bir Gemini API anahtarÄ± ekleyin veya sol panelden promptu kopyalayÄ±p kendi gÃ¶rsellerinizi yÃ¼kleyin.',
      });
      return;
    }

    const { prompt, model, frames, transparent } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 10) {
      res.status(400).json({ code: 'INVALID_PROMPT', error: 'GeÃ§erli bir prompt metni gerekli.' });
      return;
    }

    const selectedModel = typeof model === 'string' && ALLOWED_MODELS.has(model)
      ? model
      : 'gemini-nano-banana-3';
    const frameCount = frames === 6 ? 6 : 4;
    const useTransparent = transparent !== false;

    try {
      const { ai, imageBetaAi } = createClients(apiKey);
      const isNanoBanana3 = selectedModel === 'gemini-nano-banana-3';

      const response = isNanoBanana3
        ? await imageBetaAi.models.generateContent({
            model: 'gemini-nano-banana-3',
            contents: {
              parts: [{ text: prompt.trim() }],
            },
            config: {
              imageConfig: {
                aspectRatio: frameCount === 6 ? '8:1' : '4:1',
                imageSize: '1K',
                ...(useTransparent ? { background: Background.TRANSPARENT } : {}),
              },
            },
          })
        : await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite-image',
            contents: {
              parts: [{ text: prompt.trim() }],
            },
            config: {
              imageConfig: {
                aspectRatio: '21:9',
              },
            },
          });

      let imageDataUrl: string | null = null;
      let mimeType = 'image/png';
      let noteText = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data && !imageDataUrl) {
          mimeType = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mimeType};base64,${part.inlineData.data}`;
        } else if (part.text) {
          noteText += part.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          code: 'NO_IMAGE_RETURNED',
          error: noteText.trim() || 'Model yanÄ±tÄ±nda gÃ¶rsel verisi dÃ¶nmedi.',
        });
        return;
      }

      res.json({
        imageDataUrl,
        mimeType,
        modelUsed: selectedModel,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({
        code: formatted.code,
        error: formatted.message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Sprite Studio listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

