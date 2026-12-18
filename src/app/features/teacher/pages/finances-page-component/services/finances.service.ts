import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { Observable, Subscription, finalize, forkJoin } from 'rxjs';

import { environment } from '../../../../../../environments/environment';
import { IProblemDetails } from '../../../../../shared/models/problem-details';
import { PagedResult } from '../../../../../shared/models/paged-result.model';
import { FinanceSummary } from '../../../models/finance-summary.model';
import {
  FinanceSummaryApiResponse,
  MonthlyRevenueApiPoint,
} from '../../../models/teacher-finances-response.model';
import { Transaction } from '../../../models/transaction.model';

@Service()
export class FinancesService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/Teachers/finances`;
  private readonly pageSize = 10;

  private loadSub?: Subscription;
  private pageSub?: Subscription;

  // First load (summary + first page). The page owns this state.
  public readonly loading = signal(false);
  public readonly loadError = signal(false);

  // Moving between pages. Only the transactions card reacts to this.
  public readonly pageLoading = signal(false);
  public readonly pageError = signal(false);
  private readonly requestedPage = signal(1);

  public readonly summary = signal<FinanceSummary | null>(null);
  public readonly monthlyRevenue = signal<MonthlyRevenueApiPoint[]>([]);
  public readonly transactions = signal<PagedResult<Transaction> | null>(null);

  public loadFinances(): void {
    this.loadSub?.unsubscribe();
    this.pageSub?.unsubscribe();
    this.loadError.set(false);
    this.pageError.set(false);
    this.pageLoading.set(false);
    this.requestedPage.set(1);
    this.loading.set(true);

    this.loadSub = forkJoin({
      summary: this.http.get<FinanceSummaryApiResponse>(`${this.endpoint}/summary`),
      page: this.fetchPage(1),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ summary, page }) => {
          const { monthlyRevenue, ...totals } = summary;
          this.summary.set(totals);
          this.monthlyRevenue.set(monthlyRevenue ?? []);
          this.transactions.set(page);
        },
        error: (error: HttpErrorResponse) => {
          this.logFailure(error);
          this.loadError.set(true);
        },
      });
  }

  public loadPage(pageNumber: number): void {
    this.pageSub?.unsubscribe();
    this.requestedPage.set(pageNumber);
    this.pageError.set(false);
    this.pageLoading.set(true);

    this.pageSub = this.fetchPage(pageNumber)
      .pipe(finalize(() => this.pageLoading.set(false)))
      .subscribe({
        next: (page) => this.transactions.set(page),
        error: (error: HttpErrorResponse) => {
          this.logFailure(error);
          this.pageError.set(true);
        },
      });
  }

  public retryPage(): void {
    this.loadPage(this.requestedPage());
  }

  private fetchPage(pageNumber: number): Observable<PagedResult<Transaction>> {
    return this.http.get<PagedResult<Transaction>>(this.endpoint, {
      params: { pageNumber, pageSize: this.pageSize },
    });
  }

  private logFailure(error: HttpErrorResponse): void {
    const problem = error.error as IProblemDetails | undefined;
    console.error(
      'Failed to load teacher finances',
      problem?.detail ?? problem?.title ?? error.message,
    );
  }
}