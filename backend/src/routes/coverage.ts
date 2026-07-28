import { Router } from 'express';
import { z } from 'zod';
import { getCoverage } from '../services/coverageService.js';

const router = Router();
const query = z.object({ indicatorId: z.string().optional() });

router.get('/', (req, res, next) => {
  try {
    const { indicatorId } = query.parse(req.query);
    res.json(getCoverage(indicatorId));
  } catch (err) {
    next(err);
  }
});

export default router;
