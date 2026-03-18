import {
  addContribution,
  getAllFunds,
  getEnabledFunds,
  updateFundCurrentInvested,
} from './db.js';
import { calculateAllocations, getEnabledRatioSum, roundCny, sumTargetRatio } from './domain.js';
import type { ContributionRecord, PortfolioFund } from './types.js';

export function getPortfolio() {
  const funds = getAllFunds();
  return {
    funds,
    total_invested: roundCny(funds.reduce((sum, fund) => sum + fund.current_invested, 0)),
  };
}

export function validatePortfolioFunds(funds: PortfolioFund[]) {
  if (!Array.isArray(funds) || funds.length === 0) {
    throw new Error('funds must not be empty');
  }

  for (const fund of funds) {
    if (!fund.name || typeof fund.name !== 'string') {
      throw new Error('fund name is required');
    }

    if (fund.currency !== 'CNY') {
      throw new Error('only CNY is supported');
    }

    if (!(fund.target_ratio >= 0)) {
      throw new Error('target_ratio must be >= 0');
    }

    if (!(fund.current_invested >= 0)) {
      throw new Error('current_invested must be >= 0');
    }
  }

  if (Math.abs(sumTargetRatio(funds) - 1) > 1e-9) {
    throw new Error('target_ratio sum must equal 1');
  }

  if (Math.abs(getEnabledRatioSum(funds) - 1) > 1e-9) {
    throw new Error('enabled target_ratio sum must equal 1');
  }
}

export function calculateContributionPlan(totalAmount: number) {
  if (!(totalAmount > 0)) {
    throw new Error('total_amount must be > 0');
  }

  return {
    total_amount: roundCny(totalAmount),
    allocations: calculateAllocations(getAllFunds(), totalAmount),
  };
}

function isIso8601DateString(value: string) {
  return !Number.isNaN(new Date(value).getTime());
}

export function commitContribution(input: {
  date: string;
  total_amount: number;
  allocations: Record<string, unknown>;
  note?: string;
}) {
  const { date, total_amount: totalAmount, allocations, note } = input;

  if (!date || !isIso8601DateString(date)) {
    throw new Error('date must be a valid ISO 8601 string');
  }

  if (!(totalAmount > 0)) {
    throw new Error('total_amount must be > 0');
  }

  if (!allocations || typeof allocations !== 'object' || Array.isArray(allocations)) {
    throw new Error('allocations is required');
  }

  const enabledFunds = getEnabledFunds();
  if (enabledFunds.length === 0) {
    throw new Error('no enabled funds in portfolio');
  }

  const expectedIds = new Set(enabledFunds.map((fund) => String(fund.id)));
  const providedIds = Object.keys(allocations);
  if (providedIds.length !== expectedIds.size || providedIds.some((id) => !expectedIds.has(id))) {
    throw new Error('allocations must match enabled fund ids exactly');
  }

  let allocationSum = 0;
  for (const fund of enabledFunds) {
    const amount = Number(allocations[String(fund.id)]);
    if (!(amount >= 0)) {
      throw new Error('allocation amount must be >= 0 for each enabled fund');
    }

    allocationSum += amount;
  }

  if (roundCny(allocationSum) !== roundCny(totalAmount)) {
    throw new Error('allocations total must equal total_amount');
  }

  for (const fund of enabledFunds) {
    const addedAmount = Number(allocations[String(fund.id)]);
    updateFundCurrentInvested(fund.id as number, roundCny(fund.current_invested + addedAmount));
  }

  const record: ContributionRecord = {
    date: new Date(date).toISOString(),
    total_amount: roundCny(totalAmount),
    allocations: Object.fromEntries(
      Object.entries(allocations).map(([id, value]) => [id, roundCny(Number(value))]),
    ),
    note: typeof note === 'string' && note.length > 0 ? note : undefined,
  };

  addContribution(record);
  return { success: true, record };
}

export function buildReminder(dateInput?: string) {
  const date = dateInput ?? new Date().toISOString();
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('date must be a valid ISO 8601 string');
  }

  const due = parsed.toISOString().slice(8, 10) === '15';
  return {
    date: parsed.toISOString(),
    due,
    message: due
      ? '今天是每月 15 号，请按既定目标比例检查并执行本月加仓。'
      : '每月 15 号可生成提醒文案，提醒用户按既定目标比例执行加仓。',
    guide: '先查看组合，再调用 /contributions/calculate；确认后才调用 /contributions/commit 写入记录。',
  };
}
