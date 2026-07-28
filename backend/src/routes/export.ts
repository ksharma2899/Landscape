import { Router } from 'express';
import { z } from 'zod';
import { listObservations } from '../services/observationsService.js';
import { toCsv } from '../services/csvExportService.js';

const router = Router();
const params = z.object({ indicatorId: z.string() });

// Every observation, across every indicator — the "download everything"
// option (requirement 4), distinct from the per-indicator full export below
// and from the frontend's client-side "scoped to what's shown" CSV export.
router.get('/all', (_req, res) => {
  const observations = listObservations({});
  const csv = toCsv(observations);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="landscape-full-dataset.csv"');
  res.send(csv);
});

// Full-dataset export, distinct from the frontend's client-side "scoped to
// what's currently shown" CSV export — this always returns every row for
// the indicator regardless of active filters.
router.get('/full/:indicatorId', (req, res, next) => {
  try {
    const { indicatorId } = params.parse(req.params);
    const observations = listObservations({ indicatorId });
    if (!observations.length) {
      res.status(404).json({ error: `No observations for indicator: ${indicatorId}` });
      return;
    }
    const csv = toCsv(observations);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${indicatorId}-full.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
