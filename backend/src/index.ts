import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// `npm run dev --workspace=backend` runs with cwd set to backend/, so the
// bare `import 'dotenv/config'` (which resolves .env relative to cwd) was
// silently missing the project's actual .env at the repo root — resolve an
// explicit, cwd-independent path instead.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import express from 'express';
import cors from 'cors';
import districtsRouter from './routes/districts.js';
import statesRouter from './routes/states.js';
import indicatorsRouter from './routes/indicators.js';
import observationsRouter from './routes/observations.js';
import coverageRouter from './routes/coverage.js';
import sourcesRouter from './routes/sources.js';
import exportRouter from './routes/export.js';
import actorsRouter from './routes/actors.js';
import gdpRouter from './routes/gdp.js';
import gdpFactorsRouter from './routes/gdpFactors.js';
import insightsRouter from './routes/insights.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 4000;

app.use(cors());
app.use(express.json());

app.use('/api/districts', districtsRouter);
app.use('/api/states', statesRouter);
app.use('/api/indicators', indicatorsRouter);
app.use('/api/observations', observationsRouter);
app.use('/api/coverage', coverageRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/export', exportRouter);
app.use('/api/actors', actorsRouter);
app.use('/api/gdp', gdpRouter);
app.use('/api/gdp', gdpFactorsRouter);
app.use('/api/insights', insightsRouter);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use(errorHandler);

app.listen(port, () => {
  console.log(`Landscape backend listening on http://localhost:${port}`);
});
