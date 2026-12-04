import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { Subscription } from 'rxjs';
import { PaginatorComponent } from '../../../shared/components/paginator/paginator';
import { ActivityEvent, ActivityLogStats, RoleFilter } from '../models/activity-log.model';
import { ActivityLogService } from '../services/activity-log.service';
import { FilterChipsComponent } from './components/filter-chips/filter-chips.component';
import { KpiStripComponent } from './components/kpi-strip/kpi-strip.component';
import { LogPageHeaderComponent } from './components/log-page-header/log-page-header.component';
import { LogTableComponent } from './components/log-table/log-table.component';
import { LogToolbarComponent } from './components/log-toolbar/log-toolbar.component';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-activity-log',
  imports: [
    LogPageHeaderComponent,
    KpiStripComponent,
    LogToolbarComponent,
    FilterChipsComponent,
    LogTableComponent,
    PaginatorComponent,
    NgmMotionDirective,
  ],
  templateUrl: './activity-log.component.html',
})
export class ActivityLogPageComponent implements OnInit {
  private readonly activityLogService = inject(ActivityLogService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  protected readonly pageSize = PAGE_SIZE;

  protected readonly stats = signal<ActivityLogStats | null>(null);
  protected readonly events = signal<ActivityEvent[]>([]);
  protected readonly pageNumber = signal(1);
  protected readonly totalCount = signal(0);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly activeFilter = signal<RoleFilter>('all');
  protected readonly searchQuery = signal('');

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)),
  );

  protected readonly isFiltered = computed(
    () => this.activeFilter() !== 'all' || this.searchQuery().trim() !== '',
  );

  protected readonly filteredEvents = computed(() => {
    const filter = this.activeFilter();
    const query = this.searchQuery().trim().toLowerCase();

    return this.events().filter((ev) => {
      const matchesRole = filter === 'all' || ev.role === filter;
      const matchesSearch =
        !query || ev.user.toLowerCase().includes(query) || ev.action.toLowerCase().includes(query);
      return matchesRole && matchesSearch;
    });
  });

  protected readonly chipCounts = computed(() => {
    const events = this.events();
    const counts: Record<Exclude<RoleFilter, 'guest'>, number> = {
      all: events.length,
      teacher: 0,
      assistant: 0,
      student: 0,
      admin: 0,
      system: 0,
    };

    for (const event of events) {
      if (event.role in counts) {
        counts[event.role as Exclude<RoleFilter, 'guest'>]++;
      }
    }

    return counts;
  });

  public ngOnInit(): void {
    this.loadPage(1);
  }

  protected loadPage(page: number): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);

    this.request = this.activityLogService
      .getActivityLog((page - 1) * PAGE_SIZE, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res.stats) this.stats.set(res.stats);
          this.events.set(res.events);
          this.totalCount.set(res.totalCount);
          this.pageNumber.set(page);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  protected onFilterChange(filter: RoleFilter): void {
    this.activeFilter.set(filter);
  }
}