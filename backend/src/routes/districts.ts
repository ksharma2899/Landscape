import { Router } from 'express';
import { z } from 'zod';
import { listDistricts } from '../services/observationsService.js';

const router = Router();
const query = z.object({ stateLgdCode: z.string().optional() });

router.get('/', (req, res, next) => {
  try {
    const { stateLgdCode } = query.parse(req.query);
    res.json(listDistricts(stateLgdCode));
  } catch (err) {
    next(err);
  }
});

export default router;
