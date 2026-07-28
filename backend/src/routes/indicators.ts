import { Router } from 'express';
import { z } from 'zod';
import { listIndicators } from '../services/observationsService.js';

const router = Router();
const query = z.object({ domain: z.string().optional() });

router.get('/', (req, res, next) => {
  try {
    const { domain } = query.parse(req.query);
    res.json(listIndicators(domain));
  } catch (err) {
    next(err);
  }
});

export default router;
