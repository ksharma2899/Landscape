import { Router } from 'express';
import { z } from 'zod';
import { listObservations } from '../services/observationsService.js';

const router = Router();
const query = z.object({
  indicatorId: z.string().optional(),
  stateLgdCode: z.string().optional(),
  districtLgdCode: z.string().optional(),
  domain: z.string().optional(),
});

router.get('/', (req, res, next) => {
  try {
    const filters = query.parse(req.query);
    res.json(listObservations(filters));
  } catch (err) {
    next(err);
  }
});

export default router;
