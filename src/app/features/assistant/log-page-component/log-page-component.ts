import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  bootstrapClockHistory,
  bootstrapExclamationTriangle,
  bootstrapInbox,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { Subscription } from 'rxjs';
import { PaginatorComponent } from '../../../shared/components/paginator/paginator';
import { FilterKey, LogEntry } from '../models/log.model';
import { FilterChipsComponent } from './components/filter-chips/filter-chips.component';
import { LogTableComponent } from './components/log-table/log-table.component';
import { LogService } from './services/log.service';

@Component({
  selector: 'app-log-page-component',
  imports: [
    DecimalPipe,
    NgIcon,
    TranslatePipe,
    NgmMotionDirective,
    PaginatorComponent,
    FilterChipsComponent,
    LogTableComponent,
  ],
  templateUrl: './log-page-component.html',
  viewProviders: [
    provideIcons({ bootstrapClockHistory, bootstrapExclamationTriangle, bootstrapInbox }),
  ],
})
export class LogPageComponent implements OnInit {
  private readonly logService = inject(LogService);
  private readonly destroyRef = inject(DestroyRef);
  private sub?: Subscription;

  protected readonly spring = { type: 'spring', stiffness: 260, damping: 24 } as const;
  protected readonly pageSize = 8;
  protected readonly skeletonRows = [0, 1, 2, 3, 4];

  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly loaded = signal(false);

  protected readonly logs = signal<LogEntry[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly activeFilter = signal<FilterKey>('all');

  protected readonly totalPages = computed(() => Math.ceil(this.totalCount() / this.pageSize));

  public ngOnInit(): void {
    this.load(1);
  }

  protected load(page: number): void {
    this.sub?.unsubscribe();
    this.pageNumber.set(page);
    this.loading.set(true);
    this.error.set(false);

    this.sub = this.logService
      .getLogs(page, this.pageSize, this.activeFilter())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.logs.set(res.items);
          this.totalCount.set(res.totalCount);
          this.loaded.set(true);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  protected onFilterChange(key: FilterKey): void {
    if (key === this.activeFilter()) return;
    this.activeFilter.set(key);
    this.load(1);
  }

  protected onPageChange(page: number): void {
    this.load(page);
  }
}