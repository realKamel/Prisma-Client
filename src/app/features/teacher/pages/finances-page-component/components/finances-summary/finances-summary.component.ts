import { PercentPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import {
  bootstrapArrowDown,
  bootstrapArrowUp,
  bootstrapCashStack,
  bootstrapGraphUpArrow,
  bootstrapPercent,
  bootstrapWallet2,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { CountUpDirective } from '../../../../../../shared/directives/count-up/count-up.directive';
import { FinanceSummary } from '../../../../models/finance-summary.model';

const K = 'TEACHER.FINANCES.SUMMARY';

interface SummaryCard {
  id: string;
  labelKey: string;
  labelValue: number | null;
  value: number;
  icon: string;
  tileClass: string;
  valueClass: string;
  subKey: string;
  subValue: number | null;
  subClass: string;
  trend: 'up' | 'down' | null;
}

@Component({
  selector: 'app-finances-summary',
  imports: [CountUpDirective, NgIcon, NgmMotionDirective, PercentPipe, TranslatePipe],
  templateUrl: './finances-summary.component.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowDown,
      bootstrapArrowUp,
      bootstrapCashStack,
      bootstrapGraphUpArrow,
      bootstrapPercent,
      bootstrapWallet2,
    }),
  ],
})
export class FinancesSummaryComponent {
  public readonly summary = input.required<FinanceSummary>();

  protected readonly cards = computed<SummaryCard[]>(() => {
    const s = this.summary();
    const growth = Number(s.monthGrowthPercent) || 0;
    const up = growth >= 0;

    return [
      {
        id: 'total',
        labelKey: `${K}.TOTAL_LABEL`,
        labelValue: null,
        value: s.totalRevenue,
        icon: 'bootstrapWallet2',
        tileClass: 'bg-primary/10 text-primary',
        valueClass: 'text-ink',
        subKey: `${K}.TOTAL_SUB`,
        subValue: null,
        subClass: 'text-muted',
        trend: null,
      },
      {
        id: 'month',
        labelKey: `${K}.MONTH_LABEL`,
        labelValue: null,
        value: s.monthRevenue,
        icon: 'bootstrapGraphUpArrow',
        tileClass: 'bg-mint/15 text-mint',
        valueClass: 'text-ink',
        subKey: up ? `${K}.MONTH_SUB_UP` : `${K}.MONTH_SUB_DOWN`,
        subValue: Math.abs(growth),
        subClass: up ? 'text-mint' : 'text-coral',
        trend: up ? 'up' : 'down',
      },
      {
        id: 'fee',
        labelKey: `${K}.FEE_LABEL`,
        labelValue: s.platformFeeRate,
        value: s.platformFeeAmount,
        icon: 'bootstrapPercent',
        tileClass: 'bg-coral/10 text-coral',
        valueClass: 'text-coral',
        subKey: `${K}.FEE_SUB`,
        subValue: s.platformFeeRate,
        subClass: 'text-muted',
        trend: null,
      },
      {
        id: 'net',
        labelKey: `${K}.NET_LABEL`,
        labelValue: null,
        value: s.netProfit,
        icon: 'bootstrapCashStack',
        tileClass: 'bg-mint/15 text-mint',
        valueClass: 'text-mint',
        subKey: `${K}.NET_SUB`,
        subValue: null,
        subClass: 'text-muted',
        trend: null,
      },
    ];
  });
}