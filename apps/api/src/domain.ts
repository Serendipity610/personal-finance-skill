import type { PortfolioFund } from './types.js';

export function roundCny(value: number) {
  return Math.round(value * 100) / 100;
}

export function isIso8601String(value: string) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && value.includes('T');
}

export function sumTargetRatio(funds: PortfolioFund[]) {
  return funds.reduce((sum, fund) => sum + fund.target_ratio, 0);
}

export function getEnabledRatioSum(funds: PortfolioFund[]) {
  return funds.filter((fund) => fund.enabled).reduce((sum, fund) => sum + fund.target_ratio, 0);
}

export function calculateAllocations(funds: PortfolioFund[], totalAmount: number) {
  const enabledFunds = funds.filter((fund) => fund.enabled);
  if (enabledFunds.length === 0) {
    throw new Error('no enabled funds in portfolio');
  }

  const enabledRatioSum = getEnabledRatioSum(funds);
  if (Math.abs(enabledRatioSum - 1) > 1e-9) {
    throw new Error('enabled target_ratio sum must equal 1');
  }

  const allocations: Record<string, number> = {};
  let allocated = 0;

  for (const [index, fund] of enabledFunds.entries()) {
    const fundId = String(fund.id);
    if (index === enabledFunds.length - 1) {
      allocations[fundId] = roundCny(totalAmount - allocated);
      continue;
    }

    const amount = roundCny(totalAmount * fund.target_ratio);
    allocations[fundId] = amount;
    allocated += amount;
  }

  return allocations;
}
