export type Currency = 'CNY';

export interface PortfolioFund {
  id?: number;
  name: string;
  code?: string;
  target_ratio: number;
  current_invested: number;
  currency: Currency;
  enabled: boolean;
}

export interface ContributionRecord {
  id?: number;
  date: string;
  total_amount: number;
  allocations: Record<string, number>;
  note?: string;
}
