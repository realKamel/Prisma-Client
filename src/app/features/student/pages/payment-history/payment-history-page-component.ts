import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { bootstrapExclamationTriangle, bootstrapInbox } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { PaymentHistoryService } from '../../../../domain/payments/services/payment/payment-history.service';
import {
  pageEntranceAnimate,
  pageEntranceInitial,
  pageEntranceTransition,
  stateSwapTransition,
} from '../../../../shared/animations/motion.animations';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb';
import {
  PaymentFilter,
  PaymentFilterCounts,
  PaymentHistoryStatsDto,
  PaymentRecordDto,
} from '../../models/payment-history.model';
import { FilterChipsComponent } from './components/filter-chips-component/filter-chips-component';
import { PaymentCardComponent } from './components/payment-card-component/payment-card-component';
import { StatsStripComponent } from './components/stats-strip-component/stats-strip-component';

const EMPTY_STATS: PaymentHistoryStatsDto = {
  totalAmount: 0,
  lessonsPurchased: 0,
  activeLessons: 0,
  expiredLessons: 0,
};

@Component({
  selector: 'app-payment-history-page',
  imports: [
    BreadcrumbComponent,
    StatsStripComponent,
    FilterChipsComponent,
    PaymentCardComponent,
    NgIcon,
    TranslatePipe,
    NgmMotionDirective,
  ],
  viewProviders: [provideIcons({ bootstrapExclamationTriangle, bootstrapInbox })],
  templateUrl: './payment-history-page-component.html',
})
export class PaymentHistoryPageComponent {
  private readonly paymentHistoryService = inject(PaymentHistoryService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageInitial = pageEntranceInitial;
  protected readonly pageAnimate = pageEntranceAnimate;
  protected readonly pageTransition = pageEntranceTransition;
  protected readonly stateTransition = stateSwapTransition;

  protected readonly breadcrumbItems = [{ labelKey: 'PAYMENT.HISTORY.BREADCRUMB.CURRENT' }];
  protected readonly skeletonStats = [0, 1, 2, 3];
  protected readonly skeletonChips = [0, 1, 2, 3];
  protected readonly skeletonRows = [0, 1, 2, 3];

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly stats = signal<PaymentHistoryStatsDto>(EMPTY_STATS);
  protected readonly payments = signal<PaymentRecordDto[]>([]);
  protected readonly activeFilter = signal<PaymentFilter>('ALL');

  protected readonly filteredPayments = computed<PaymentRecordDto[]>(() => {
    const filter = this.activeFilter();
    const all = this.payments();
    return filter === 'ALL' ? all : all.filter((p) => p.method === filter);
  });

  protected readonly filterCounts = computed<PaymentFilterCounts>(() => {
    const all = this.payments();
    return {
      ALL: all.length,
      ONLINE: all.filter((p) => p.method === 'ONLINE').length,
      CODE: all.filter((p) => p.method === 'CODE').length,
      TEACHER_GRANT: all.filter((p) => p.method === 'TEACHER_GRANT').length,
    };
  });

  protected readonly emptyKey = computed(() =>
    this.payments().length > 0
      ? 'PAYMENT.HISTORY.EMPTY.FILTERED'
      : 'PAYMENT.HISTORY.EMPTY.NONE',
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.stats.set(EMPTY_STATS);
    this.payments.set([]);
    this.activeFilter.set('ALL');

    this.paymentHistoryService
      .getPaymentHistory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.stats.set(res.stats);
          this.payments.set(res.payments);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }
}