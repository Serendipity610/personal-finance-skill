import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import { closeDatabase, getAllContributions, getAllFunds, resetDatabase, setFunds } from './db.js';
import {
  buildReminder,
  calculateContributionPlan,
  commitContribution,
  getPortfolio,
  validatePortfolioFunds,
} from './service.js';
import type { PortfolioFund } from './types.js';

const testDbFile = path.join(os.tmpdir(), 'personnal-finance-skill.test.sqlite');
process.env.DB_FILE = testDbFile;

beforeEach(() => {
  resetDatabase();
});

after(() => {
  closeDatabase();
  if (fs.existsSync(testDbFile)) {
    fs.rmSync(testDbFile, { force: true });
  }
});

function savePortfolio(funds: PortfolioFund[]) {
  validatePortfolioFunds(funds);
  setFunds(funds);
  return getPortfolio();
}

test('runs the full portfolio contribution flow', () => {
  const portfolio = savePortfolio([
    {
      name: '沪深300ETF联接A',
      code: '000001',
      target_ratio: 0.25,
      current_invested: 1000,
      currency: 'CNY',
      enabled: true,
    },
    {
      name: '中证红利指数A',
      code: '000002',
      target_ratio: 0.25,
      current_invested: 2000,
      currency: 'CNY',
      enabled: true,
    },
    {
      name: '黄金ETF联接A',
      code: '000003',
      target_ratio: 0.25,
      current_invested: 3000,
      currency: 'CNY',
      enabled: true,
    },
    {
      name: '国债指数A',
      code: '000004',
      target_ratio: 0.25,
      current_invested: 4000,
      currency: 'CNY',
      enabled: true,
    },
  ]);

  assert.equal(portfolio.total_invested, 10000);
  assert.equal(portfolio.funds.length, 4);

  const plan = calculateContributionPlan(5000);
  assert.deepEqual(plan.allocations, {
    '1': 1250,
    '2': 1250,
    '3': 1250,
    '4': 1250,
  });

  const commitResult = commitContribution({
    date: '2026-03-15',
    total_amount: 5000,
    allocations: plan.allocations,
    note: 'March contribution',
  });

  assert.equal(commitResult.success, true);
  assert.equal(commitResult.record.date, '2026-03-15T00:00:00.000Z');

  const updatedPortfolio = getPortfolio();
  assert.equal(updatedPortfolio.total_invested, 15000);

  const funds = getAllFunds();
  assert.deepEqual(
    funds.map((fund) => fund.current_invested),
    [2250, 3250, 4250, 5250],
  );

  const records = getAllContributions();
  assert.equal(records.length, 1);
  assert.equal(records[0].total_amount, 5000);
  assert.equal(records[0].note, 'March contribution');
});

test('lets the last enabled fund absorb rounding residuals', () => {
  savePortfolio([
    { name: 'FundA', target_ratio: 0.3333, current_invested: 0, currency: 'CNY', enabled: true },
    { name: 'FundB', target_ratio: 0.3333, current_invested: 0, currency: 'CNY', enabled: true },
    { name: 'FundC', target_ratio: 0.3334, current_invested: 0, currency: 'CNY', enabled: true },
  ]);

  const plan = calculateContributionPlan(100);
  assert.deepEqual(plan.allocations, {
    '1': 33.33,
    '2': 33.33,
    '3': 33.34,
  });
});

test('returns reminder copy for the 15th day', () => {
  const reminder = buildReminder('2026-03-15T00:00:00.000Z');

  assert.equal(reminder.due, true);
  assert.match(reminder.message, /15/);
});
