import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { bootstrapExclamationTriangle } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { PaginatorComponent } from '../../../../../../shared/components/paginator/paginator';
import { PagedResult } from '../../../../../../shared/models/paged-result.model';
import { Transaction } from '../../../../models/transaction.model';

@Component({
  selector: 'app-finances-transactions',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    NgIcon,
    NgmMotionDirective,
    PaginatorComponent,
    TranslatePipe,
  ],
  templateUrl: './finances-transactions.component.html',
  viewProviders: [provideIcons({ bootstrapExclamationTriangle })],
})
export class FinancesTransactionsComponent {
  public readonly page = input.required<PagedResult<Transaction>>();
  /** True while another page is being fetched. */
  public readonly loading = input(false);
  /** True when the last page fetch failed. */
  public readonly failed = input(false);

  public readonly pageChange = output<number>();
  public readonly retry = output<void>();

  protected readonly subtitleKey = computed(() =>
    this.page().totalCount === 1
      ? 'TEACHER.FINANCES.TRANSACTIONS.SUBTITLE_ONE'
      : 'TEACHER.FINANCES.TRANSACTIONS.SUBTITLE_MANY',
  );

  protected readonly skeletonRows = computed(() =>
    Array.from({ length: Math.max(1, Math.min(this.page().pageSize, 10)) }, (_, i) => i),
  );

  protected delay(i: number): number {
    return Math.min(i, 10) * 0.04;
  }
}