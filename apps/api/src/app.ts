import express from 'express';
import portfolioRouter from './routes/portfolio.js';
import contributionsRouter from './routes/contributions.js';
import { buildReminder } from './service.js';

export function createApp() {
  const app = express();

  app.use(express.json());
  app.use('/portfolio', portfolioRouter);
  app.use('/contributions', contributionsRouter);

  app.get('/', (_req, res) => {
    res.json({ message: 'personnal-finance-skill API is running' });
  });

  app.get('/reminder', (req, res) => {
    try {
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      return res.json(buildReminder(date));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'failed to build reminder';
      return res.status(400).json({ error: message });
    }
  });

  return app;
}

export default createApp();
