import { Router } from 'express';
import { setFunds } from '../db.js';
import { getPortfolio, validatePortfolioFunds } from '../service.js';
import type { PortfolioFund } from '../types.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(getPortfolio());
});

router.put('/', (req, res) => {
  const funds = req.body?.funds as PortfolioFund[] | undefined;
  if (!Array.isArray(funds)) {
    return res.status(400).json({ error: 'funds must be an array' });
  }

  try {
    validatePortfolioFunds(funds);
    setFunds(funds);
    return res.json(getPortfolio());
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to update portfolio';
    return res.status(400).json({ error: message });
  }
});

export default router;
