import { Money } from '../../../domain/value-objects/money.model';
import { FinanceSummary } from './finance-summary.model';

/** Raw transaction item as returned by the API (no derived fields). */
export interface TransactionApiItem {
  id: string;
  studentName: string;
  lessonTitle: string;
  money: Money;
  date: string;
}

export interface MonthlyRevenueApiPoint {
  year: number;
  month: number; // 1-12
  amount: number;
  isCurrent: boolean;
}

/** GET /Teachers/finances/summary. Rates are fractions: 0.15 means 15%. */
export interface FinanceSummaryApiResponse extends FinanceSummary {
  monthlyRevenue: MonthlyRevenueApiPoint[];
}