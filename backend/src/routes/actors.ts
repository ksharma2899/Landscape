import { Router } from 'express';
import { z } from 'zod';
import { listActors, listActorFunding } from '../services/actorsService.js';

const router = Router();
const query = z.object({
  stateLgdCode: z.string().optional(),
  districtLgdCode: z.string().optional(),
  domain: z.string().optional(),
});

router.get('/', (_req, res) => {
  res.json(listActors());
});

router.get('/funding', (req, res, next) => {
  try {
    const filters = query.parse(req.query);
    res.json(listActorFunding(filters));
  } catch (err) {
    next(err);
  }
});

export default router;
