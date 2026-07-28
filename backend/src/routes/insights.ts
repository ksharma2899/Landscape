import { Router } from 'express';
import { z } from 'zod';
import { callInsightsChat } from '../services/insightsService.js';
import { isOpenAiConfigured, OpenAiNotConfiguredError } from '../services/openai.js';

const router = Router();

const chatBody = z.object({
  domain: z.string().nullable(),
  indicatorIds: z.array(z.string()),
  stateLgdCodes: z.array(z.string()),
  periods: z.array(z.string()),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })),
});

router.get('/status', (_req, res) => {
  res.json({ configured: isOpenAiConfigured() });
});

router.post('/chat', async (req, res, next) => {
  try {
    const { domain, indicatorIds, stateLgdCodes, periods, messages } = chatBody.parse(req.body);
    const reply = await callInsightsChat({ domain, indicatorIds, stateLgdCodes, periods }, messages);
    res.json({ reply });
  } catch (err) {
    if (err instanceof OpenAiNotConfiguredError) {
      res.status(501).json({ error: 'OPENAI_API_KEY not configured — set a real, rotated key in .env to enable live chat.' });
      return;
    }
    next(err);
  }
});

export default router;
