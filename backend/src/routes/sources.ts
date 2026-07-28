import fs from 'node:fs';
import { Router } from 'express';
import { SOURCES_PATH } from '../config.js';

const router = Router();

router.get('/', (_req, res) => {
  const sources = JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf-8'));
  res.json(sources);
});

export default router;
