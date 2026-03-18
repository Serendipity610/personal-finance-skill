import { Router } from 'express';
import { calculateContributionPlan, commitContribution } from '../service.js';

const router = Router();

router.post('/calculate', (req, res) => {
  try {
    return res.json(calculateContributionPlan(Number(req.body?.total_amount)));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to calculate allocations';
    return res.status(400).json({ error: message });
  }
});

router.post('/commit', (req, res) => {
  try {
    return res.json(commitContribution(req.body));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to commit contribution';
    return res.status(400).json({ error: message });
  }
});

export default router;
