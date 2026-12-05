import { Component, input } from '@angular/core';
import {
  bootstrapCheckCircleFill,
  bootstrapMortarboardFill,
  bootstrapStars,
  bootstrapXCircleFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CountUpDirective } from '../../../../../../shared/directives/count-up/count-up.directive';
import { PaymentHistoryStatsDto } from '../../../../models/payment-history.model';

interface StatTileConfig {
  key: keyof PaymentHistoryStatsDto;
  icon: string;
  labelKey: string;
  iconBg: string;
  iconColor: string;
  compact?: boolean;
}

@Component({
  selector: 'app-stats-strip',
  imports: [CountUpDirective, NgIcon, TranslatePipe],
  viewProviders: [
    provideIcons({
      bootstrapStars,
      bootstrapMortarboardFill,
      bootstrapCheckCircleFill,
      bootstrapXCircleFill,
    }),
  ],
  templateUrl: './stats-strip-component.html',
})
export class StatsStripComponent {
  readonly stats = input.required<PaymentHistoryStatsDto>();

  protected readonly tiles: StatTileConfig[] = [
    {
      key: 'totalAmount',
      icon: 'bootstrapStars',
      labelKey: 'PAYMENT.HISTORY.STATS.TOTAL',
      iconBg: 'bg-[rgba(247,201,72,0.12)]',
      iconColor: 'text-star',
      compact: true,
    },
    {
      key: 'lessonsPurchased',
      icon: 'bootstrapMortarboardFill',
      labelKey: 'PAYMENT.HISTORY.STATS.PURCHASED',
      iconBg: 'bg-[rgba(var(--color-primary-rgb),0.12)]',
      iconColor: 'text-primary-light',
    },
    {
      key: 'activeLessons',
      icon: 'bootstrapCheckCircleFill',
      labelKey: 'PAYMENT.HISTORY.STATS.ACTIVE',
      iconBg: 'bg-[rgba(78,203,141,0.12)]',
      iconColor: 'text-mint',
    },
    {
      key: 'expiredLessons',
      icon: 'bootstrapXCircleFill',
      labelKey: 'PAYMENT.HISTORY.STATS.EXPIRED',
      iconBg: 'bg-[rgba(240,106,106,0.10)]',
      iconColor: 'text-coral',
    },
  ];
}