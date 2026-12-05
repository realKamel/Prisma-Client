import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { CountUpDirective } from '../../../../../shared/directives/count-up/count-up.directive';
import { ActivityLogStats } from '../../../models/activity-log.model';
import { KpiTile } from '../../../models/activity-ui.model';

const tile = (
  label: string,
  value: number,
  sub: string,
  accentBorderClass: string,
): KpiTile => ({
  label,
  value,
  sub,
  valueColorClass: 'text-ink',
  accentBorderClass,
});

@Component({
  selector: 'app-kpi-strip',
  imports: [CountUpDirective, NgmMotionDirective, TranslatePipe],
  templateUrl: './kpi-strip.component.html',
})
export class KpiStripComponent {
  public readonly stats = input<ActivityLogStats | null>(null);
  public readonly loading = input(false);

  protected readonly skeletonTiles = [0, 1, 2, 3];

  protected readonly showSkeleton = computed(() => this.loading() && !this.stats());

  protected readonly tiles = computed<KpiTile[]>(() => {
    const s = this.stats();
    if (!s) return [];

    return [
      tile('ACTIVITY_LOG_PAGE.KPI.TOTAL_EVENTS', s.totalEvents, 'ACTIVITY_LOG_PAGE.KPI.TOTAL_EVENTS_SUB', 'border-t-primary'),
      tile('ACTIVITY_LOG_PAGE.KPI.TODAY_EVENTS', s.todayEvents, 'ACTIVITY_LOG_PAGE.KPI.TODAY_EVENTS_SUB', 'border-t-mint'),
      tile('ACTIVITY_LOG_PAGE.KPI.ACTIVE_USERS', s.activeUsers, 'ACTIVITY_LOG_PAGE.KPI.ACTIVE_USERS_SUB', 'border-t-star'),
      tile('ACTIVITY_LOG_PAGE.KPI.ALERTS', s.alerts, 'ACTIVITY_LOG_PAGE.KPI.ALERTS_SUB', 'border-t-coral'),
    ];
  });
}