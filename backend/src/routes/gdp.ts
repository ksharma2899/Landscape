import { Router } from 'express';
import { z } from 'zod';
import { callGdpChat, getGdpReference, isOpenAiConfigured, OpenAiNotConfiguredError } from '../services/gdpService.js';

const router = Router();

const DOMAINS = [
  'Health and nutrition',
  'Education and skills',
  'Gender equity',
  'Economic security and livelihoods',
  'Basic services, housing, and connectivity',
  'Demography and social inclusion',
] as const;

const chatBody = z.object({
  domain: z.enum(DOMAINS),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })),
});

router.get('/reference', (_req, res) => {
  res.json(getGdpReference());
});

router.get('/status', (_req, res) => {
  res.json({ configured: isOpenAiConfigured() });
});

router.post('/chat', async (req, res, next) => {
  try {
    const { domain, messages } = chatBody.parse(req.body);
    const { reply, changed } = await callGdpChat(domain, messages);
    res.json({ reply, changed });
  } catch (err) {
    if (err instanceof OpenAiNotConfiguredError) {
      res.status(501).json({ error: 'OPENAI_API_KEY not configured — set a real, rotated key in .env to enable live chat.' });
      return;
    }
    next(err);
  }
});

export default router;
