import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCompass,
  lucideGauge,
  lucideHistory,
  lucideInfo,
  lucideMenu,
  lucideRotateCw,
  lucideSparkles,
  lucideWifiOff,
  lucideListChecks
} from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { ActivityFeedComponent } from './Components/activity-feed-component/activity-feed-component';
import { DashboardHeaderComponent } from './Components/dashboard-header-component/dashboard-header-component';
import { KpiStripComponent } from './Components/kpi-strip-component/kpi-strip-component';
import { AssistantDashboardService } from './services/assistant-dashboard.service';
import { TOUR_KEYS, TourStep } from '../../../core/models/tour.model';
import { autoStartTour } from '../../../core/services/tours/auto-start-tour';
import { TourStepDirective } from '../../../shared/directives/tour-step/tour-step.directive';
import { TasksCardComponent } from './Components/tasks-card/tasks-card';

@Component({
  selector: 'app-assistant-dashboard',
  imports: [
    DashboardHeaderComponent,
    KpiStripComponent,
    ActivityFeedComponent,
    NgIcon,
    TranslatePipe,
    TourStepDirective,
    TasksCardComponent
  ],
  templateUrl: './assistant-dashboard-component.html',
  viewProviders: [provideIcons({ lucideWifiOff, lucideRotateCw, lucideInfo })],
})
export class AssistantDashboardComponent {
  private readonly dashboardService = inject(AssistantDashboardService);

  protected readonly skeletonCards = [0, 1, 2, 3];

  protected readonly dashboard = rxResource({
    stream: () => this.dashboardService.getDashboardData(),
  });

  constructor() {
    autoStartTour({
      key: TOUR_KEYS.assistant.welcome,
      steps: () => this.tourSteps(),
      ready: () => this.dashboard.hasValue() && !this.dashboard.isLoading(),
    });
  }

  private tourSteps(): TourStep[] {
    const P = 'TOUR.ASSISTANT.WELCOME';
    const s = (id: string, key: string, extra: Partial<TourStep>): TourStep => ({
      element: `[data-tour-step="assistant-welcome-${id}"]`,
      titleKey: `${P}.${key}.TITLE`,
      descriptionKey: `${P}.${key}.DESCRIPTION`,
      ...extra,
    });

    const rtl = getComputedStyle(document.body).direction === 'rtl';
    const side = rtl ? 'left' : 'right';
    const isMobile = window.matchMedia('(max-width: 47.99rem)').matches;
    // The KPI strip only renders for the policies the assistant holds.
    const hasKpis = (this.dashboard.value()?.kpis.length ?? 0) > 0;

    return [
      s('hero', 'HERO', { side: 'bottom', icon: lucideSparkles }),
      ...(hasKpis ? [s('kpis', 'KPIS', { side: 'bottom', icon: lucideGauge })] : []),
      s('tasks', 'TASKS', { side: 'top', icon: lucideListChecks, motion: 'pulse' }),
      s('activity', 'ACTIVITY', { side: 'top', icon: lucideHistory }),
      // Below md the sidebar is an off-screen drawer, so one step on its toggle covers it.
      ...(isMobile
        ? [s('menu', 'MENU', { side: 'bottom', icon: lucideMenu })]
        : [s('sidebar', 'SIDEBAR', { side, icon: lucideCompass })]),
    ];
  }
}