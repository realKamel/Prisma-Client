import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PaymentFilter, PaymentFilterCounts } from '../../../../models/payment-history.model';

interface FilterChipConfig {
  key: PaymentFilter;
  labelKey: string;
}

@Component({
  selector: 'app-filter-chips',
  imports: [DecimalPipe, TranslatePipe],
  templateUrl: './filter-chips-component.html',
})
export class FilterChipsComponent {
  readonly counts = input.required<PaymentFilterCounts>();
  readonly activeFilter = input<PaymentFilter>('ALL');
  readonly filterChange = output<PaymentFilter>();

  protected readonly chips: FilterChipConfig[] = [
    { key: 'ALL', labelKey: 'PAYMENT.HISTORY.FILTERS.ALL' },
    { key: 'ONLINE', labelKey: 'PAYMENT.HISTORY.FILTERS.ONLINE' },
    { key: 'CODE', labelKey: 'PAYMENT.HISTORY.FILTERS.CODE' },
    { key: 'TEACHER_GRANT', labelKey: 'PAYMENT.HISTORY.FILTERS.TEACHER_GRANT' },
  ];
}