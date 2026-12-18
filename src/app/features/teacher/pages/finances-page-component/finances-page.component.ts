import { Component, OnInit, Signal, computed, inject } from '@angular/core';
import {
  bootstrapCashStack,
  bootstrapExclamationTriangle,
  bootstrapInbox,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { PagedResult } from '../../../../shared/models/paged-result.model';
import { FinanceSummary } from '../../models/finance-summary.model';
import { MonthlyRevenueApiPoint } from '../../models/teacher-finances-response.model';
import { Transaction } from '../../models/transaction.model';
import { FinancesChartComponent } from './components/finances-chart/finances-chart';
import { FinancesSummaryComponent } from './components/finances-summary/finances-summary.component';
import { FinancesTransactionsComponent } from './components/finances-transactions/finances-transactions.component';
import { FinancesService } from './services/finances.service';

@Component({
  selector: 'app-finances-page',
  imports: [
    FinancesSummaryComponent,
    FinancesChartComponent,
    FinancesTransactionsComponent,
    NgmMotionDirective,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './finances-page.component.html',
  viewProviders: [
    provideIcons({ bootstrapCashStack, bootstrapExclamationTriangle, bootstrapInbox }),
  ],
})
export class FinancesPageComponent implements OnInit {
  private readonly financesService = inject(FinancesService);

  protected readonly summary: Signal<FinanceSummary | null> = this.financesService.summary;
  protected readonly monthlyRevenue: Signal<MonthlyRevenueApiPoint[]> =
    this.financesService.monthlyRevenue;
  protected readonly transactions: Signal<PagedResult<Transaction> | null> =
    this.financesService.transactions;
  protected readonly loading: Signal<boolean> = this.financesService.loading;
  protected readonly failed: Signal<boolean> = this.financesService.loadError;
  protected readonly pageLoading: Signal<boolean> = this.financesService.pageLoading;
  protected readonly pageFailed: Signal<boolean> = this.financesService.pageError;

  protected readonly hasRevenue = computed(() => this.monthlyRevenue().some((p) => p.amount > 0));

  protected readonly skeletonTiles = [1, 2, 3, 4];
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  public ngOnInit(): void {
    this.financesService.loadFinances();
  }

  protected retry(): void {
    this.financesService.loadFinances();
  }

  protected changePage(page: number): void {
    this.financesService.loadPage(page);
  }

  protected retryPage(): void {
    this.financesService.retryPage();
  }
}