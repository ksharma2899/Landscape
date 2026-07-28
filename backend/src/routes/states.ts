import { Router } from 'express';
import { listStates } from '../services/observationsService.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(listStates());
});

export default router;
